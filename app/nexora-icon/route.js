import { ImageResponse } from 'next/og';
const size = { width: 512, height: 512 };
const contentType = 'image/png';
export function GET() { return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',background:'#302119',alignItems:'center',justifyContent:'center'}}><svg width="320" height="320" viewBox="0 0 104 104"><defs><linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffe3c4"/><stop offset="1" stopColor="#ac6236"/></linearGradient></defs><path fill="url(#c)" d="M0 0H27L104 77V104H77L0 27ZM0 44L27 71V104H0ZM77 0H104V58L77 31Z"/></svg></div>,size); }
