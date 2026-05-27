import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SATOSHI_PER_BTC = 100000000;

function formatBTC(satoshi: number): string {
  return (satoshi / SATOSHI_PER_BTC).toFixed(8) + " BTC";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const address = url.searchParams.get("address");

    if (!address) {
      return new Response(JSON.stringify({ error: "Bitcoin address parameter required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Clean and validate address
    const cleanAddress = address.trim();

    // Basic Bitcoin address validation
    const btcRegex = /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,89}$/;
    if (!btcRegex.test(cleanAddress)) {
      return new Response(JSON.stringify({
        error: "Invalid Bitcoin address format",
        note: "Valid formats: Legacy (1...), P2SH (3...), Bech32 (bc1...)"
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use Blockstream API or Blockchain.com API
    const blockstreamUrl = `https://blockstream.info/api/address/${cleanAddress}`;

    const response = await fetch(blockstreamUrl);

    if (!response.ok) {
      // Fallback to blockchain.com API
      const blockchainUrl = `https://blockchain.info/balance?active=${cleanAddress}`;
      const backupResponse = await fetch(blockchainUrl);

      if (!backupResponse.ok) {
        return new Response(JSON.stringify({
          error: "Failed to fetch Bitcoin address data",
          note: "Address services unavailable"
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const backupData = await backupResponse.json();
      const addrData = backupData[cleanAddress];

      const result = {
        address: cleanAddress,
        balance: addrData.final_balance || 0,
        balanceFormatted: formatBTC(addrData.final_balance || 0),
        totalReceived: addrData.total_received || 0,
        totalReceivedFormatted: formatBTC(addrData.total_received || 0),
        totalSent: (addrData.total_received || 0) - (addrData.final_balance || 0),
        totalSentFormatted: formatBTC((addrData.total_received || 0) - (addrData.final_balance || 0)),
        transactionCount: addrData.n_tx || 0,
        unconfirmedBalance: 0,
        unconfirmedTxCount: 0,
      };

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();

    const result = {
      address: cleanAddress,
      balance: data.chain_stats.funded_txo_sum - data.chain_stats.spent_txo_sum || 0,
      balanceFormatted: formatBTC(data.chain_stats.funded_txo_sum - data.chain_stats.spent_txo_sum || 0),
      totalReceived: data.chain_stats.funded_txo_sum || 0,
      totalReceivedFormatted: formatBTC(data.chain_stats.funded_txo_sum || 0),
      totalSent: data.chain_stats.spent_txo_sum || 0,
      totalSentFormatted: formatBTC(data.chain_stats.spent_txo_sum || 0),
      transactionCount: data.chain_stats.tx_count || 0,
      firstSeen: data.chain_stats.first_tx_time ? new Date(data.chain_stats.first_tx_time * 1000).toISOString() : undefined,
      lastSeen: data.chain_stats.last_tx_time ? new Date(data.chain_stats.last_tx_time * 1000).toISOString() : undefined,
      unconfirmedBalance: (data.mempool_stats?.funded_txo_sum || 0) - (data.mempool_stats?.spent_txo_sum || 0),
      unconfirmedTxCount: data.mempool_stats?.tx_count || 0,
    };

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
