import type report from '../../public/results/tiny.json'
import type { Shape } from '../inference/tiny'

export const categories=['Learned','Neural Surgery','Hybrid'] as const
export type Category=typeof categories[number]
export const repo='https://github.com/codevon-com/connect-four-benchmark'
export const base=import.meta.env.BASE_URL
export interface Entry {
  id:string; name:string; category:Category; baseline:boolean; description:string; runtime:string
  source:string; weights:string; results:string; games:string; decisions:string
}
export type Report = Omit<typeof report,'shapes'|'research'|'elo'> & {
 shapes:Shape; research:Record<string,string|number|string[]|null> & {trainingCostUSD:number|null}; elo:number|null
}
export type Model=Entry & {report:Report}
export type Move={c:number; scores?:number[]; ms?:number}
export type Match={start:string;seq:string;pair:[string,string];moves:Move[];firstError:Record<string,number>;winner:string|null;seed:number}
export async function get<T>(path:string):Promise<T>{
 const res=await fetch(base+path)
 if(!res.ok) throw Error('Cannot load '+path)
 return res.json()
}
export async function catalog(){
 const entries=await get<Entry[]>('models/manifest.json')
 return Promise.all(entries.map(async (m)=>({...m, report:await get<Report>(m.results)})))
}
export const pct=(n:number)=> (n*100).toFixed(2)+'%'
export const num=(n:number)=> n.toLocaleString('en-US',{maximumFractionDigits:2})
export const ms=(n?:number)=>n==null?'—':n<.01?'<0.01 ms':num(n)+' ms'
export const nameOf=(id:string,models:Model[])=>models.find(m=>m.id===id)?.name??({oracle:'Perfect Solver',human:'Human',random:'Random'} as Record<string,string>)[id]
export const outcome=(score:number)=>score>0?'win':score===0?'draw':'loss'
export function mistake(move:Move){
 if(!move.scores)return false
 return Math.sign(move.scores[move.c])<Math.sign(Math.max(...move.scores))
}
export const pareto=(rows:Model[])=>rows.filter(a=>!rows.some(b=>b.report.params<=a.report.params&&b.report.metrics.accuracy.rate>=a.report.metrics.accuracy.rate&&(b.report.params<a.report.params||b.report.metrics.accuracy.rate>a.report.metrics.accuracy.rate)))
