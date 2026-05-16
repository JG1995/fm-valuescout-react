use arrow::array::{Array, Float64Array, Float64Builder};
use arrow::datatypes::{DataType, Field};
use arrow::record_batch::RecordBatch;
use evalexpr::{ContextWithMutableVariables, HashMapContext, Value};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;

use crate::util::arrow_helpers::percentile_rank;

pub use crate::metric_persistence::{load_custom_metrics as load, save_custom_metrics as save};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum MetricProvenance {
    Preset,
    User,
}

impl Default for MetricProvenance {
    fn default() -> Self {
        Self::User
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomMetric {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    pub formula: String,
    #[serde(default)]
    pub provenance: MetricProvenance,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
}

impl CustomMetric {
    pub fn metric_refs(&self) -> Vec<String> {
        let mut refs = Vec::new();
        let mut chars = self.formula.chars().peekable();
        while let Some(c) = chars.next() {
            if c == '@' {
                let mut name = String::new();
                while let Some(&nc) = chars.peek() {
                    if nc.is_alphanumeric() || nc == '_' || nc == '-' {
                        name.push(nc);
                        chars.next();
                    } else {
                        break;
                    }
                }
                if !name.is_empty() && !refs.contains(&name) {
                    refs.push(name);
                }
            }
        }
        refs
    }
}

pub fn eval_formula(formula: &str, values: &HashMap<String, f64>) -> Option<f64> {
    let mut ctx = HashMapContext::new();
    let expr = replace_at_refs(formula, values, &mut ctx)?;
    evalexpr::eval_float_with_context(&expr, &ctx).ok()
}

fn replace_at_refs(
    formula: &str,
    values: &HashMap<String, f64>,
    ctx: &mut HashMapContext,
) -> Option<String> {
    let mut out = String::with_capacity(formula.len());
    let mut chars = formula.chars().peekable();
    let mut n = 0u32;

    while let Some(c) = chars.next() {
        if c == '@' {
            let mut name = String::new();
            while let Some(&nc) = chars.peek() {
                if nc.is_alphanumeric() || nc == '_' || nc == '-' {
                    name.push(nc);
                    chars.next();
                } else {
                    break;
                }
            }
            if name.is_empty() {
                continue;
            }
            let val = values.get(&name).copied().unwrap_or(f64::NAN);
            let safe = format!("__v{n}__");
            n += 1;
            ctx.set_value(safe.clone(), Value::Float(val)).ok()?;
            out.push_str(&safe);
        } else {
            out.push(c);
        }
    }
    Some(out)
}

pub fn compute_derived_metrics(
    pct_batch: &RecordBatch,
    custom_metrics: &[CustomMetric],
) -> Result<RecordBatch, String> {
    let num_rows = pct_batch.num_rows();
    let mut col_index: HashMap<String, usize> = pct_batch
        .schema()
        .fields()
        .iter()
        .enumerate()
        .map(|(i, f)| (f.name().clone(), i))
        .collect();

    let mut batch = pct_batch.clone();

    for cm in custom_metrics {
        let mut raw = vec![f64::NAN; num_rows];

        let ref_indices: Vec<(String, usize)> = cm
            .metric_refs()
            .into_iter()
            .filter_map(|name| {
                col_index.get(&name).map(|&idx| (name, idx))
            })
            .collect();

        let ref_arrays: Vec<(String, &Float64Array)> = ref_indices
            .iter()
            .filter_map(|(name, idx)| {
                batch
                    .column(*idx)
                    .as_any()
                    .downcast_ref::<Float64Array>()
                    .map(|arr| (name.clone(), arr))
            })
            .collect();

        for row in 0..num_rows {
            let mut values = HashMap::with_capacity(ref_arrays.len());
            for (name, arr) in &ref_arrays {
                if arr.is_null(row) {
                    continue;
                }
                values.insert(name.clone(), arr.value(row));
            }
            raw[row] = eval_formula(&cm.formula, &values).unwrap_or(f64::NAN);
        }

        let mut pool: Vec<f64> = raw.iter().copied().filter(|v| v.is_finite()).collect();
        pool.sort_unstable_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
        let all_same = pool.len() <= 1 || pool.first() == pool.last();

        let mut builder = Float64Builder::with_capacity(num_rows);
        for &v in &raw {
            if v.is_nan() {
                builder.append_null();
            } else if all_same {
                builder.append_value(50.0);
            } else {
                builder.append_value(percentile_rank(&pool, v));
            }
        }

        let col: Arc<dyn Array> = Arc::new(builder.finish());
        let mut fields = batch.schema().fields().to_vec();
        fields.push(Arc::new(Field::new(&cm.name, DataType::Float64, true)));
        let schema = Arc::new(arrow::datatypes::Schema::new(fields));
        let mut cols = batch.columns().to_vec();
        let new_idx = cols.len();
        cols.push(col);
        batch = RecordBatch::try_new(schema, cols)
            .map_err(|e| format!("batch extend {}: {e}", cm.name))?;
        col_index.insert(cm.name.clone(), new_idx);
    }

    Ok(batch)
}
