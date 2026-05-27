import { Globe, Server, Mail, Shield, Clock, ExternalLink } from "lucide-react";
import type { DNSResult } from "../../types/osint";

interface Props {
  data: DNSResult;
}

export default function DNSResult({ data }: Props) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">{data.domain}</h3>
              <p className="text-white/40 text-sm">DNS Lookup Results</p>
            </div>
          </div>
          <a
            href={`https://viewdns.info/dnshistory.php?domain=${data.domain}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/40 hover:text-white flex items-center gap-1 text-sm"
          >
            Historical DNS
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* IP Addresses */}
      {data.ipAddresses.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
            <Server size={14} />
            IP Addresses
          </div>
          <div className="flex flex-wrap gap-2">
            {data.ipAddresses.map((ip, i) => (
              <a
                key={i}
                href={`#ip:${ip}`}
                className="px-3 py-1 bg-white/5 rounded-lg font-mono text-sm hover:bg-white/10 transition-colors cursor-pointer"
              >
                {ip}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* DNS Records */}
      {data.records.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Shield size={14} />
            DNS Records
          </div>
          <div className="space-y-2">
            {data.records.map((record, i) => (
              <div key={i} className="bg-white/5 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-white/10 rounded text-xs font-medium">{record.type}</span>
                  {record.ttl && <span className="text-white/30 text-xs">TTL: {record.ttl}s</span>}
                </div>
                <div className="space-y-1">
                  {record.values.map((val, j) => (
                    <div key={j} className="font-mono text-sm text-white/80 truncate">{val}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MX Records */}
      {data.mxRecords.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Mail size={14} />
            Mail Servers (MX)
          </div>
          <div className="space-y-2">
            {data.mxRecords.map((mx, i) => (
              <div key={i} className="flex items-center justify-between bg-white/5 rounded-lg px-3 py-2">
                <span className="font-mono text-sm">{mx.server}</span>
                <span className="text-white/40 text-xs">Priority: {mx.priority}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TXT Records */}
      {data.txtRecords.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Shield size={14} />
            TXT Records
          </div>
          <div className="space-y-1">
            {data.txtRecords.map((txt, i) => (
              <div key={i} className="bg-white/5 rounded px-3 py-2 font-mono text-xs text-white/60 truncate">
                {txt}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Nameservers */}
      {data.nameservers.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Server size={14} />
            Nameservers
          </div>
          <div className="flex flex-wrap gap-2">
            {data.nameservers.map((ns, i) => (
              <div key={i} className="px-3 py-1 bg-white/5 rounded-lg font-mono text-sm">
                {ns}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WHOIS Info */}
      {(data.registrar || data.createdDate || data.expiryDate) && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Clock size={14} />
            Domain Info
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.registrar && (
              <div className="bg-white/5 rounded-lg p-3">
                <div className="text-white/40 text-xs mb-1">Registrar</div>
                <div className="text-sm">{data.registrar}</div>
              </div>
            )}
            {data.createdDate && (
              <div className="bg-white/5 rounded-lg p-3">
                <div className="text-white/40 text-xs mb-1">Created</div>
                <div className="text-sm">{new Date(data.createdDate).toLocaleDateString()}</div>
              </div>
            )}
            {data.expiryDate && (
              <div className="bg-white/5 rounded-lg p-3">
                <div className="text-white/40 text-xs mb-1">Expiry</div>
                <div className="text-sm">{new Date(data.expiryDate).toLocaleDateString()}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DNSSEC */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-white/40 text-sm">DNSSEC</span>
          <span className={`px-2 py-1 rounded text-xs ${data.dnssec ? "bg-green-500/20 text-green-400" : "bg-white/10 text-white/40"}`}>
            {data.dnssec ? "Enabled" : "Not enabled"}
          </span>
        </div>
      </div>
    </div>
  );
}
