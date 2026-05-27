import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ETHERSCAN_API_KEY = Deno.env.get("ETHERSCAN_API_KEY");
const ETHERWEI_DIVISOR = 1e18;

function formatEth(wei: string): string {
  const weiNum = BigInt(wei || "0");
  const eth = Number(weiNum) / ETHERWEI_DIVISOR;
  return eth.toFixed(6) + " ETH";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const address = url.searchParams.get("address");

    if (!address) {
      return new Response(JSON.stringify({ error: "Ethereum address parameter required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleanAddress = address.trim().toLowerCase();

    // Validate Ethereum address (0x followed by 40 hex characters)
    const ethRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!ethRegex.test(cleanAddress)) {
      return new Response(JSON.stringify({
        error: "Invalid Ethereum address format",
        note: "Valid format: 0x followed by 40 hexadecimal characters"
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use Etherscan API (free tier, no key needed for basic info)
    const etherscanApiKey = ETHERSCAN_API_KEY || "YourApiKeyToken";
    const balanceUrl = `https://api.etherscan.io/api?module=account&action=balance&address=${cleanAddress}&tag=latest&apikey=${etherscanApiKey}`;

    const balanceResponse = await fetch(balanceUrl);
    const balanceData = await balanceResponse.json();

    if (balanceData.status !== "1") {
      // If Etherscan fails or rate limited, use fallback
      return new Response(JSON.stringify({
        address: cleanAddress,
        balance: "0",
        balanceUSD: "$0.00",
        transactionCount: 0,
        isContract: false,
        hasTokens: false,
        note: "Ethereum API rate limited. Try again later."
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const balanceWei = balanceData.result || "0";

    // Get transaction count
    const txCountUrl = `https://api.etherscan.io/api?module=proxy&action=eth_getTransactionCount&address=${cleanAddress}&tag=latest&apikey=${etherscanApiKey}`;
    const txCountResponse = await fetch(txCountUrl);
    const txCountData = await txCountResponse.json();
    const txCount = txCountData.result ? parseInt(txCountData.result, 16) : 0;

    // Check if contract (has code)
    const codeUrl = `https://api.etherscan.io/api?module=proxy&action=eth_getCode&address=${cleanAddress}&tag=latest&apikey=${etherscanApiKey}`;
    const codeResponse = await fetch(codeUrl);
    const codeData = await codeResponse.json();
    const isContract = codeData.result && codeData.result !== "0x";

    // Get token list
    const tokenUrl = `https://api.etherscan.io/api?module=account&action=tokentx&address=${cleanAddress}&startblock=0&endblock=99999999&sort=asc&apikey=${etherscanApiKey}`;
    const tokenResponse = await fetch(tokenUrl);
    const tokenData = await tokenResponse.json();

    const tokens: { symbol: string; name: string; balance: string; contract: string }[] = [];
    const seenTokens = new Set<string>();

    if (tokenData.result && Array.isArray(tokenData.result)) {
      for (const tx of tokenData.result) {
        if (!seenTokens.has(tx.contractAddress)) {
          seenTokens.add(tx.contractAddress);
          tokens.push({
            symbol: tx.tokenSymbol || "UNKNOWN",
            name: tx.tokenName || "Unknown Token",
            balance: "View on Etherscan",
            contract: tx.contractAddress,
          });
        }
      }
    }

    // Try to get ETH price for USD conversion
    let balanceUSD = "N/A";
    try {
      const priceUrl = `https://api.etherscan.io/api?module=stats&action=ethprice&apikey=${etherscanApiKey}`;
      const priceResponse = await fetch(priceUrl);
      const priceData = await priceResponse.json();
      if (priceData.result?.ethusd) {
        const ethValue = Number(balanceWei) / ETHERWEI_DIVISOR;
        const usdValue = ethValue * parseFloat(priceData.result.ethusd);
        balanceUSD = `$${usdValue.toFixed(2)}`;
      }
    } catch {
      // Price lookup failed, continue without it
    }

    const result = {
      address: cleanAddress,
      balance: formatEth(balanceWei),
      balanceUSD,
      transactionCount: txCount,
      isContract,
      hasTokens: tokens.length > 0,
      tokens: tokens.slice(0, 10), // Limit to 10 tokens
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
