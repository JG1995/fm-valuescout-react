use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::{Arc, RwLock};

use crate::archetype_loader::{load_default_archetypes, Archetype};
use crate::custom_metrics::CustomMetric;

/// Composite key for archetype scores: (name, phase, position_group).
/// Archetype names can repeat across phases and position groups
/// (e.g. "Centre Forward" exists in both In-Possession and Out-of-Possession),
/// so all three fields are required for unique identification.
pub type ArchetypeKey = (String, String, String);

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
}

impl AppState {
    pub fn new() -> Self {
        Self {
            players: RwLock::new(None),
            archetypes: RwLock::new(load_default_archetypes()),
            custom_metrics: RwLock::new(Vec::new()),
        }
    }
}
