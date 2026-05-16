use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, RwLock};

use crate::archetype::model::{load_default_archetypes, Archetype};
use crate::metric::model::CustomMetric;
use crate::squad::recruitment::CachedGaps;

pub type ArchetypeKey = (String, String);

#[derive(Clone)]
pub struct PrecomputedData {
    pub raw: RecordBatch,
    pub percentiles_all: RecordBatch,
    pub percentiles_by_position: HashMap<String, RecordBatch>,
    pub archetype_scores: HashMap<ArchetypeKey, RecordBatch>,
}

pub struct AppState {
    pub players: RwLock<Option<Arc<PrecomputedData>>>,
    pub archetypes: RwLock<Vec<Archetype>>,
    pub custom_metrics: RwLock<Vec<CustomMetric>>,
    pub import_generation: AtomicU64,
    pub recruitment_cache: RwLock<HashMap<String, CachedGaps>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            players: RwLock::new(None),
            archetypes: RwLock::new(load_default_archetypes()),
            custom_metrics: RwLock::new(Vec::new()),
            import_generation: AtomicU64::new(0),
            recruitment_cache: RwLock::new(HashMap::new()),
        }
    }

    pub fn bump_import_generation(&self) -> u64 {
        self.import_generation.fetch_add(1, Ordering::SeqCst)
    }

    pub fn current_import_generation(&self) -> u64 {
        self.import_generation.load(Ordering::SeqCst)
    }

    pub fn invalidate_recruitment_cache(&self) {
        if let Ok(mut cache) = self.recruitment_cache.write() {
            cache.clear();
        }
    }
}
