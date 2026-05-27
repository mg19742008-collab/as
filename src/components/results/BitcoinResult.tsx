import { Bitcoin, ArrowUpRight, ArrowDownRight, Hash, Clock, ExternalLink } from "lucide-react";
import type { BitcoinResult } from "../../types/osint";

interface Props {
  data: BitcoinResult;
}

export default function BitcoinResult({ data }: Props) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-orange-500/20 flex items-center justify-center">
              <Bitcoin className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">Bitcoin Address</h3>
              <p className="font-mono text-sm text-white/60 truncate max-w-md">{data.address}</p>
            </div>
          </div>
          <a
            href={`https://blockstream.info/address/${data.address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/40 hover:text-white flex items-center gap-1 text-sm"
          >
            View on Blockstream
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Balance */}
      <div className="p-6 border-b border-white/5 bg-gradient-to-r from-orange-500/10 to-transparent">
        <div className="text-white/40 text-sm mb-2">Current Balance</div>
        <div className="text-3xl font-bold font-mono">{data.balanceFormatted}</div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-white/5">
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <ArrowDownRight size={12} className="text-green-400" />
            Total Received
          </div>
          <div className="font-mono text-sm">{data.totalReceivedFormatted}</div>
        </div>
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <ArrowUpRight size={12} className="text-red-400" />
            Total Sent
          </div>
          <div className="font-mono text-sm font-mono text-sm">{data.totalSentFormatted}</div>
        </div>
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <Hash size={12} />
            Transactions
          </div>
          <div className="font-mono text-sm">{data.transactionCount}</div>
        </div>
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <Clock size={12} />
            Status
          </div>
          <div className="text-sm">{data.unconfirmedTxCount > 0 ? `${data.unconfirmedTxCount} pending` : "Confirmed"}</div>
        </div>
      </div>

      {/* Unconfirmed */}
      {data.unconfirmedBalance > 0 && (
        <div className="p-4 border-b border-white/5 bg-yellow-500/5">
          <div className="flex items-center justify-between">
            <span className="text-yellow-400/80 text-sm">Unconfirmed Balance</span>
            <span className="font-mono text-yellow-400">{(data.unconfirmedBalance / 100000000).toFixed(8)} BTC</span>
          </div>
        </div>
      )}

      {/* Activity Timeline */}
      {(data.firstSeen || data.lastSeen) && (
        <div className="p-4 space-y-2">
          {data.firstSeen && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/40">First Activity</span>
              <span className="font-mono">{new Date(data.firstSeen).toLocaleDateString()}</span>
            </div>
          )}
          {data.lastSeen && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/40">Last Activity</span>
              <span className="font-mono">{new Date(data.lastSeen).toLocaleDateString()}</span>
            </div>
          )}
        </div>
      )}

      {/* Note */}
      {data.note && (
        <div className="p-4 bg-white/5 text-white/40 text-sm text-center">
          {data.note}
        </div>
      )}

      {/* External Links */}
      <div className="p-4 flex flex-wrap gap-2">
        <a
          href={`https://www.blockchain.com/btc/address/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition-colors flex items-center gap-1"
        >
          Blockchain.com <ExternalLink size={12} />
        </a>
        <a
          href={`https://mempool.space/address/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition-colors flex items-center gap-1"
        >
          Mempool.space <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
