import content from './data/demo.json';
export const data=content;
export const base=import.meta.env.BASE_URL;
export const path=(p='')=>base.replace(/\/$/,'')+'/'+p.replace(/^\//,'');
export const district=(id: string|null)=>data.neighborhoods.find(x=>x.id===id);
export const theme=(id:string)=>data.themes.find(x=>x.id===id);
