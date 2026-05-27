import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const domain = url.searchParams.get("domain");

    if (!domain) {
      return new Response(JSON.stringify({ error: "Domain parameter required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Clean domain - handle full URLs, paths, and query strings
    let cleanDomain = domain.trim().toLowerCase();

    // Remove protocol
    cleanDomain = cleanDomain.replace(/^(https?:\/\/)/, "");

    // Remove www.
    cleanDomain = cleanDomain.replace(/^(www\.)/, "");

    // Remove path and query string
    cleanDomain = cleanDomain.replace(/\/.*$/, "");

    // Remove trailing slashes
    cleanDomain = cleanDomain.replace(/\/+$/, "");

    // Remove port numbers
    cleanDomain = cleanDomain.replace(/:\d+$/, "");

    const results = {
      domain: cleanDomain,
      records: [] as { type: string; values: string[]; ttl?: number }[],
      ipAddresses: [] as string[],
      nameservers: [] as string[],
      mxRecords: [] as { priority: number; server: string }[],
      txtRecords: [] as string[],
      registrar: undefined as string | undefined,
      createdDate: undefined as string | undefined,
      expiryDate: undefined as string | undefined,
      dnssec: false,
      status: "success",
    };

    // DNS over HTTPS to Cloudflare DNS
    const dnsApiBase = "https://cloudflare-dns.com/dns-query";

    const queryDNS = async (type: string): Promise<{ answers: { name: string; type: number; TTL: number; data: string }[] }> => {
      try {
        const types: Record<string, number> = { A: 1, AAAA: 28, MX: 15, TXT: 16, NS: 2, CNAME: 5, SOA: 6 };
        const qtype = types[type] || 1;
        const response = await fetch(`${dnsApiBase}?name=${encodeURIComponent(cleanDomain)}&type=${qtype}`, {
          headers: {
            Accept: "application/dns-json",
          },
        });

        if (!response.ok) {
          return { answers: [] };
        }

        const data = await response.json();
        return data;
      } catch (error) {
        console.error(`DNS query failed for type ${type}:`, error);
        return { answers: [] };
      }
    };

    // Query A records
    let aRecords;
    try {
      aRecords = await queryDNS("A");
      if (aRecords.answers?.length) {
        const ips = aRecords.answers.map(a => a.data).filter(Boolean);
        results.ipAddresses = ips;
        results.records.push({ type: "A", values: ips, ttl: aRecords.answers[0]?.TTL });
      }
    } catch (e) {
      console.error("A record query failed:", e);
    }

    // Query AAAA records
    try {
      const aaaaRecords = await queryDNS("AAAA");
      if (aaaaRecords.answers?.length) {
        const ips = aaaaRecords.answers.map(a => a.data).filter(Boolean);
        results.ipAddresses.push(...ips);
        results.records.push({ type: "AAAA", values: ips, ttl: aaaaRecords.answers[0]?.TTL });
      }
    } catch (e) {
      console.error("AAAA record query failed:", e);
    }

    // Query MX records
    try {
      const mxRecords = await queryDNS("MX");
      if (mxRecords.answers?.length) {
        const parsed = mxRecords.answers.map(mx => {
          const match = mx.data?.match(/(\d+)\s+(.+)/);
          if (match) {
            return { priority: parseInt(match[1]), server: match[2].replace(/\.$/, "") };
          }
          return null;
        }).filter(Boolean) as { priority: number; server: string }[];
        results.mxRecords = parsed;
        results.records.push({
          type: "MX",
          values: parsed.map(m => `${m.priority} ${m.server}`),
          ttl: mxRecords.answers[0]?.TTL
        });
      }
    } catch (e) {
      console.error("MX record query failed:", e);
    }

    // Query TXT records
    try {
      const txtRecords = await queryDNS("TXT");
      if (txtRecords.answers?.length) {
        const txts = txtRecords.answers.map(t => t.data?.replace(/"/g, "")).filter(Boolean);
        results.txtRecords = txts;
        results.records.push({ type: "TXT", values: txts, ttl: txtRecords.answers[0]?.TTL });
      }
    } catch (e) {
      console.error("TXT record query failed:", e);
    }

    // Query NS records
    try {
      const nsRecords = await queryDNS("NS");
      if (nsRecords.answers?.length) {
        const nameservers = nsRecords.answers.map(ns => ns.data?.replace(/\.$/, "")).filter(Boolean);
        results.nameservers = nameservers;
        results.records.push({ type: "NS", values: nameservers, ttl: nsRecords.answers[0]?.TTL });
      }
    } catch (e) {
      console.error("NS record query failed:", e);
    }

    // Query CNAME records
    try {
      const cnameRecords = await queryDNS("CNAME");
      if (cnameRecords.answers?.length) {
        const cnames = cnameRecords.answers.map(c => c.data?.replace(/\.$/, "")).filter(Boolean);
        results.records.push({ type: "CNAME", values: cnames, ttl: cnameRecords.answers[0]?.TTL });
      }
    } catch (e) {
      console.error("CNAME record query failed:", e);
    }

    // Try to get WHOIS info (limited without external API)
    try {
      const whoisResponse = await fetch(`https://api.hackertarget.com/whois/?q=${encodeURIComponent(cleanDomain)}`);
      if (whoisResponse.ok) {
        const whoisText = await whoisResponse.text();
        const registrarMatch = whoisText.match(/Registrar:\s*(.+)/i);
        if (registrarMatch) results.registrar = registrarMatch[1].trim();
        const createdMatch = whoisText.match(/Creation Date:\s*(.+)/i);
        if (createdMatch) results.createdDate = createdMatch[1].trim();
        const expiryMatch = whoisText.match(/Registry Expiry Date:\s*(.+)/i);
        if (expiryMatch) results.expiryDate = expiryMatch[1].trim();
      }
    } catch {
      // WHOIS lookup failed, continue without it
    }

    // Check DNSSEC (simplified - just assume false if we can't verify)
    results.dnssec = false;

    if (results.ipAddresses.length === 0 && results.mxRecords.length === 0 && results.nameservers.length === 0) {
      results.status = "Domain may not exist or has no DNS records";
    }

    return new Response(JSON.stringify(results), {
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
