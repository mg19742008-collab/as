import { Hexagon, Hash, Coins, FileCode, ExternalLink, Calendar } from "lucide-react";
import type { EthereumResult } from "../../types/osint";

interface Props {
  data: EthereumResult;
}

export default function EthereumResult({ data }: Props) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Hexagon className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">Ethereum Address</h3>
              <p className="font-mono text-sm text-white/60 truncate max-w-md">{data.address}</p>
            </div>
          </div>
          <a
            href={`https://etherscan.io/address/${data.address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/40 hover:text-white flex items-center gap-1 text-sm"
          >
            View on Etherscan
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Contract Badge */}
      {data.isContract && (
        <div className="p-3 bg-purple-500/10 border-b border-purple-500/20">
          <div className="flex items-center gap-2 text-purple-400 text-sm">
            <FileCode size={14} />
            This is a smart contract address
          </div>
        </div>
      )}

      {/* Balance */}
      <div className="p-6 border-b border-white/5 bg-gradient-to-r from-blue-500/10 to-transparent">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-white/40 text-sm mb-2">Balance</div>
            <div className="text-3xl font-bold font-mono">{data.balance}</div>
          </div>
          {data.balanceUSD !== "N/A" && (
            <div className="text-right">
              <div className="text-white/40 text-sm mb-2">USD Value</div>
              <div className="text-xl font-medium">{data.balanceUSD}</div>
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-px bg-white/5">
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <Hash size={12} />
            Transactions
          </div>
          <div className="font-mono text-xl">{data.transactionCount}</div>
        </div>
        <div className="bg-black/50 p-4">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
            <Coins size={12} />
            Tokens Held
          </div>
          <div className="font-mono text-xl">{data.tokens?.length || 0}</div>
        </div>
      </div>

      {/* Tokens */}
      {data.hasTokens && data.tokens && data.tokens.length > 0 && (
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-2 text-white/60 text-sm mb-3">
            <Coins size={14} />
            Token Holdings
          </div>
          <div className="space-y-2">
            {data.tokens.slice(0, 6).map((token, i) => (
              <a
                key={i}
                href={`https://etherscan.io/token/${token.contract}?a=${data.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold">
                    {token.symbol.slice(0, 2)}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{token.symbol}</div>
                    <div className="text-white/40 text-xs truncate max-w-32">{token.name}</div>
                  </div>
                </div>
                <ExternalLink size={14} className="text-white/40" />
              </a>
            ))}
            {data.tokens.length > 6 && (
              <a
                href={`https://etherscan.io/address/${data.address}#tokentxns`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center text-white/40 text-sm py-2 hover:text-white transition-colors"
              >
                View all {data.tokens.length} tokens on Etherscan
              </a>
            )}
          </div>
        </div>
      )}

      {/* Last Activity */}
      {data.lastActivity && (
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-white/40 flex items-center gap-2">
              <Calendar size={12} />
              Last Activity
            </span>
            <span className="font-mono">{new Date(data.lastActivity).toLocaleDateString()}</span>
          </div>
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
          href={`https://etherscan.io/address/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition-colors flex items-center gap-1"
        >
          Etherscan <ExternalLink size={12} />
        </a>
        <a
          href={`https://opensea.io/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition-colors flex items-center gap-1"
        >
          OpenSea <ExternalLink size={12} />
        </a>
        <a
          href={`https://dashboard.alchemy.com/check/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition-colors flex items-center gap-1"
        >
          Alchemy Check <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
