import React, {useEffect, useState} from 'react'
import {startAnalytics} from './analytics'

const CONSENT_KEY = 'amazonsan_analytics_consent'

export default function AnalyticsConsent() {
  const [choice, setChoice] = useState(() => {
    try { return localStorage.getItem(CONSENT_KEY) || 'unknown' } catch { return 'unknown' }
  })
  useEffect(() => {
    if (choice !== 'granted') return undefined
    return startAnalytics()
  }, [choice])
  const decide = value => {
    try { localStorage.setItem(CONSENT_KEY, value) } catch {}
    setChoice(value)
  }
  if (choice !== 'unknown') return <button type='button' onClick={()=>{try{localStorage.setItem(CONSENT_KEY,'unknown')}catch{};setChoice('unknown')}} aria-label='Змінити налаштування приватності' style={{position:'fixed',zIndex:9998,right:12,bottom:12,border:'1px solid #cbd2df',borderRadius:999,padding:'7px 11px',background:'#fff',color:'#26334a',fontSize:12,cursor:'pointer'}}>Приватність</button>
  return <aside role="dialog" aria-label="Налаштування аналітики" style={{
    position:'fixed', zIndex:10000, left:16, right:16, bottom:16, maxWidth:720,
    margin:'0 auto', padding:'16px 18px', border:'1px solid #d9dee8',
    borderRadius:16, background:'#fff', color:'#172033',
    boxShadow:'0 12px 40px rgba(20,30,50,.18)'
  }}>
    <strong style={{display:'block',marginBottom:6}}>Допоможи покращити AMAZONSAN</strong>
    <p style={{margin:'0 0 12px',lineHeight:1.5,fontSize:14}}>
      За твоєю згодою ми збиратимемо псевдонімізовану статистику переглядів, кліків і активності,
      щоб покращувати сайт та оцінювати рекламу. Не записуємо введений текст, паролі чи контактні дані.
      Відмова не обмежує користування сайтом.
    </p>
    <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
      <button type="button" onClick={()=>decide('granted')} style={{border:0,borderRadius:9,padding:'10px 15px',background:'#172f62',color:'#fff',fontWeight:700,cursor:'pointer'}}>Дозволити статистику</button>
      <button type="button" onClick={()=>decide('denied')} style={{border:'1px solid #cbd2df',borderRadius:9,padding:'10px 15px',background:'#fff',color:'#26334a',fontWeight:600,cursor:'pointer'}}>Відмовитися</button>
    </div>
  </aside>
}
