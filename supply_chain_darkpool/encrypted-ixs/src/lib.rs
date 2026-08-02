use arcis::*;

#[encrypted]
mod circuits {
    use arcis::*;

    pub struct EncSupplyFields {
        pub quantity:    u64,
        pub unit_price:  u64,
        pub expires_at:  u64,
    }

    pub struct SupplyMatchResult {
        pub matched:    bool,
        pub fill_qty:   u64,
    }

    #[instruction]
    pub fn register_supply(fields_ctxt: Enc<Mxe, EncSupplyFields>) -> Enc<Mxe, EncSupplyFields> {
        let fields = fields_ctxt.to_arcis();
        Mxe::get().from_arcis(fields)
    }

    #[instruction]
    pub fn match_pair(
        supply_ctxt:  Enc<Mxe, EncSupplyFields>,
        demand_ctxt:  Enc<Mxe, EncSupplyFields>,
        current_time: u64,
        caller: Shared,
    ) -> Enc<Shared, SupplyMatchResult> {
        let supply = supply_ctxt.to_arcis();
        let demand = demand_ctxt.to_arcis();

        let supply_expired = supply.expires_at > 0 && supply.expires_at < current_time;
        let demand_expired = demand.expires_at > 0 && demand.expires_at < current_time;

        let price_ok = demand.unit_price >= supply.unit_price;
        let matched  = price_ok && !supply_expired && !demand_expired;

        let fill_qty = if matched {
            if supply.quantity < demand.quantity { supply.quantity } else { demand.quantity }
        } else {
            0
        };

        let result = SupplyMatchResult { matched, fill_qty };
        caller.from_arcis(result)
    }

    #[instruction]
    pub fn apply_fill(
        offer_ctxt: Enc<Mxe, EncSupplyFields>,
        fill_qty:   u64,
    ) -> Enc<Mxe, EncSupplyFields> {
        let mut offer = offer_ctxt.to_arcis();
        offer.quantity = offer.quantity - fill_qty;
        Mxe::get().from_arcis(offer)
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
