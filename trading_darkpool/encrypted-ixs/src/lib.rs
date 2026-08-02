use arcis::*;

#[encrypted]
mod circuits {
    use arcis::*;

    /// Eén enkele order — versleutelde velden (bid/size/expires_at).
    /// asset_id/is_buy staan plaintext on-chain, dus die zitten hier niet in.
    pub struct EncOrderFields {
        pub bid:        u64,
        pub size:       u64,
        pub expires_at: u64,
    }

    /// Resultaat van het vergelijken van twee orders (buy vs sell).
    pub struct MatchResult {
        pub matched:    bool,
        pub fill_size:  u64, // min(buy.size, sell.size)
    }

    /// Versleutelt een nieuwe order (bid/size/expires_at) voor opslag in
    /// een klein per-order account. Geen boek-brede state nodig.
    #[instruction]
    pub fn place_order(fields_ctxt: Enc<Mxe, EncOrderFields>) -> Enc<Mxe, EncOrderFields> {
        let fields = fields_ctxt.to_arcis();
        Mxe::get().from_arcis(fields)
    }

    /// Vergelijkt twee specifieke orders (koop vs verkoop, zelfde asset,
    /// door de client/keeper vooraf gevonden via plaintext-filters).
    /// Geeft alleen het (versleutelde) matchresultaat + fill_size terug --
    /// nooit een heel orderboek.
    #[instruction]
    pub fn match_pair(
        buy_ctxt:     Enc<Mxe, EncOrderFields>,
        sell_ctxt:    Enc<Mxe, EncOrderFields>,
        current_time: u64,
        caller: Shared,
    ) -> Enc<Shared, MatchResult> {
        let buy  = buy_ctxt.to_arcis();
        let sell = sell_ctxt.to_arcis();

        let buy_expired  = buy.expires_at  > 0 && buy.expires_at  < current_time;
        let sell_expired = sell.expires_at > 0 && sell.expires_at < current_time;

        let price_ok = buy.bid >= sell.bid;
        let matched  = price_ok && !buy_expired && !sell_expired;

        let fill_size = if matched {
            if buy.size < sell.size { buy.size } else { sell.size }
        } else {
            0
        };

        let result = MatchResult { matched, fill_size };
        caller.from_arcis(result)
    }

    /// Past een order aan na (partial) fill: vermindert size met fill_size.
    /// Retourneert alleen de nieuwe (kleine) order-staat.
    #[instruction]
    pub fn apply_fill(
        order_ctxt: Enc<Mxe, EncOrderFields>,
        fill_size:  u64,
    ) -> Enc<Mxe, EncOrderFields> {
        let mut order = order_ctxt.to_arcis();
        order.size = order.size - fill_size;
        Mxe::get().from_arcis(order)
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
