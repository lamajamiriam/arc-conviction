"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "fundTreasury", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "beneficiary", type: "address" }, { name: "title", type: "string" }, { name: "requested", type: "uint256" }], outputs: [] },
  { name: "stake", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "unstake", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "amount", type: "uint256" }], outputs: [] },
  { name: "execute", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "conviction", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "threshold", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "stakedBy", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "getProposal", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "beneficiary", type: "address" }, { name: "title", type: "string" }, { name: "requested", type: "uint256" }, { name: "totalStaked", type: "uint256" }, { name: "conviction", type: "uint256" }, { name: "lastUpdate", type: "uint256" }, { name: "executed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "treasury", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "totalProposals", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [stakeAmt, setStakeAmt] = useState("10");
  const [form, setForm] = useState({ beneficiary: "", title: "", requested: "100" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalProposals" });
  const { data: treasury, refetch: rTr } = useReadContract({ address: ADDR, abi: ABI, functionName: "treasury" });
  const { data: p, refetch: rP } = useReadContract({ address: ADDR, abi: ABI, functionName: "getProposal", args: [BigInt(viewId||"0")] });
  const { data: conv, refetch: rConv } = useReadContract({ address: ADDR, abi: ABI, functionName: "conviction", args: [BigInt(viewId||"0")] });
  const { data: thr } = useReadContract({ address: ADDR, abi: ABI, functionName: "threshold", args: [BigInt(viewId||"0")] });
  const { data: myStake, refetch: rMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "stakedBy", args: p && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!p && !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rTr(); rP(); rConv(); rMy(); reset(); setForm({beneficiary:"",title:"",requested:"100"}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const pct = conv && thr && thr > 0n ? Math.min(100, Number(conv*100n/thr)) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🌀</span><span className="font-bold text-lg">Arc Conviction</span><span className="text-xs bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded-full">{treasury?formatEther(treasury):"0"} USDC</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-purple-400 to-violet-500 bg-clip-text text-transparent">Conviction Voting 🌀</h1><p className="text-gray-400 text-sm mt-1">Stake over time — conviction unlocks funding</p></div>
        {busy && <div className="text-center text-sm text-purple-400 bg-purple-500/10 border border-purple-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex gap-2"><span className="text-sm text-gray-400 self-center">Fund treasury:</span><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"fundTreasury",value:parseEther("100")})} disabled={!isConnected||busy} className="ml-auto px-4 py-2 bg-gray-700 text-white font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">+100 USDC</button></div>
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-purple-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"New Proposal":"Stake / View"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Beneficiary</label><input value={form.beneficiary} onChange={e=>setForm(f=>({...f,beneficiary:e.target.value}))} placeholder="0x..." className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-purple-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Title</label><input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Requested (USDC)</label><input value={form.requested} onChange={e=>setForm(f=>({...f,requested:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500" /></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.beneficiary as `0x${string}`,form.title,parseEther(form.requested||"0")]})} disabled={!isConnected||busy||!form.title} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-purple-500 to-violet-500 text-white hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Proposal 🌀"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Proposal ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500" />
          {p && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{p.title}</h3><p className="text-xs text-gray-500">to {fmt(p.beneficiary)} · {formatEther(p.requested)} USDC</p></div>{p.executed && <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded-full">Funded ✅</span>}</div>
            <div className="space-y-1"><div className="flex justify-between text-sm text-gray-400"><span>Conviction</span><span>{pct}%</span></div><div className="h-3 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-purple-500 to-violet-500 transition-all" style={{width:`${pct}%`}} /></div><div className="text-xs text-gray-600">Total staked: {formatEther(p.totalStaked)} USDC (grows with time)</div></div>
            {myStake !== undefined && myStake > 0n && <div className="text-center text-sm text-purple-400">Your stake: {formatEther(myStake)} USDC</div>}
            <div className="flex gap-2"><input value={stakeAmt} onChange={e=>setStakeAmt(e.target.value)} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"stake",args:[BigInt(viewId)],value:parseEther(stakeAmt||"0")})} disabled={!isConnected||busy} className="px-3 py-2 bg-purple-500 text-white font-bold rounded-xl hover:bg-purple-400 disabled:opacity-40 text-sm">{busy?"...":"Stake"}</button>{myStake && myStake>0n && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"unstake",args:[BigInt(viewId),myStake]})} disabled={busy} className="px-3 py-2 bg-gray-700 text-white rounded-xl text-sm">Unstake</button>}</div>
            {!p.executed && pct>=100 && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"execute",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2.5 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"Execute (release funds)"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
