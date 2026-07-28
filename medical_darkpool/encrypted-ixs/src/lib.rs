use arcis::*;

#[encrypted]
mod circuits {
    use arcis::*;

    pub struct EncDatasetFields {
        pub sample_count:  u64,
        pub age_mean:      u64,
        pub gender_female: u64,
        pub data_modality: u64,
    }

    pub struct SearchQuery {
        pub min_samples:   u64,
        pub age_min:       u64,
        pub age_max:       u64,
        pub data_modality: u64,
    }

    pub struct CompatibilityResult {
        pub compatible: bool,
        pub score:      u64,
    }

    #[instruction]
    pub fn register_dataset(fields_ctxt: Enc<Mxe, EncDatasetFields>) -> Enc<Mxe, EncDatasetFields> {
        let fields = fields_ctxt.to_arcis();
        Mxe::get().from_arcis(fields)
    }

    #[instruction]
    pub fn check_compatibility(
        dataset_ctxt: Enc<Mxe, EncDatasetFields>,
        query_ctxt:   Enc<Shared, SearchQuery>,
    ) -> Enc<Shared, CompatibilityResult> {
        let dataset = dataset_ctxt.to_arcis();
        let query   = query_ctxt.to_arcis();

        let size_ok  = dataset.sample_count >= query.min_samples;
        let age_ok   = dataset.age_mean >= query.age_min && dataset.age_mean <= query.age_max;
        let modality_ok = dataset.data_modality == query.data_modality;
        let compatible = size_ok && age_ok && modality_ok;

        let mut score: u64 = 0;
        if size_ok { score += 33; }
        if age_ok { score += 33; }
        if modality_ok { score += 34; }

        let result = CompatibilityResult { compatible, score };
        query_ctxt.owner.from_arcis(result)
    }

    pub struct ReputationData {
        pub completed_trades: u64,
        pub disputes_lost:    u64,
        pub score:            u64,
    }

    pub struct ReputationEvent {
        pub is_completion: bool,
    }

    #[instruction]
    pub fn update_reputation(
        data_ctxt:  Enc<Shared, ReputationData>,
        event_ctxt: Enc<Shared, ReputationEvent>,
    ) -> Enc<Shared, ReputationData> {
        let mut data = data_ctxt.to_arcis();
        let event    = event_ctxt.to_arcis();

        if event.is_completion {
            data.completed_trades += 1;
        } else {
            data.disputes_lost += 1;
        }

        let completion_score = data.completed_trades * 10;
        let dispute_penalty  = data.disputes_lost * 25;
        let raw_score = if completion_score > dispute_penalty {
            completion_score - dispute_penalty
        } else {
            0
        };
        data.score = if raw_score > 1000 { 1000 } else { raw_score };

        data_ctxt.owner.from_arcis(data)
    }

    pub struct ThresholdCheck {
        pub score:     u64,
        pub min_score: u64,
    }

    #[instruction]
    pub fn check_threshold(request: Enc<Shared, ThresholdCheck>) -> Enc<Shared, u64> {
        let r = request.to_arcis();
        let passes = if r.score >= r.min_score { 1u64 } else { 0u64 };
        request.owner.from_arcis(passes)
    }
}
