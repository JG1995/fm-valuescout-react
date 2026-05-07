use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::{Arc, RwLock};

use crate::archetype_loader::{load_default_archetypes, Archetype};

#[derive(Clone)]
pub struct PrecomputedData {
    pub raw: RecordBatch,
    pub percentiles_all: RecordBatch,
    pub percentiles_by_position: HashMap<String, RecordBatch>,
    pub archetype_scores: HashMap<String, RecordBatch>,
}

pub struct AppState {
    pub players: RwLock<Option<Arc<PrecomputedData>>>,
    pub archetypes: Vec<Archetype>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            players: RwLock::new(None),
            archetypes: load_default_archetypes(),
        }
    }
}
