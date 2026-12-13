import React, {useCallback, useEffect, useState} from 'react'

const number = value => new Intl.NumberFormat('uk-UA').format(Number(value || 0))
export default function AnalyticsDashboard({supabase, onBack}) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const {data: result, error: queryError} = await supabase.rpc('get_analytics_overview', {p_days: days})
    if (queryError) {
      setError(queryError.message.includes('get_analytics_overview')
        ? 'Спочатку виконай SQL-міграцію supabase/monetization_analytics.sql у Supabase SQL Editor.'
        : queryError.message)
      setData(null)
    } else setData(result || null)
    setLoading(false)
  }, [supabase, days])
  useEffect(() => { load() }, [load])
  const metric = (label, value, note) => <article style={{padding:16,border:'1px solid var(--line, #d9dee8)',borderRadius:14,background:'var(--surface, #fff)'}}>
    <small style={{display:'block',color:'var(--muted, #667085)'}}>{label}</small>
    <strong style={{display:'block',fontSize:26,margin:'5px 0'}}>{value}</strong>
    {note && <small style={{color:'var(--muted, #667085)'}}>{note}</small>}
  </article>
  return <section className="account-page">
    <span className="eyebrow">AMAZONSAN · AUDIENCE ANALYTICS</span>
    <h1>Аналітика аудиторії</h1>
    <p>Псевдонімізована статистика відвідувань та взаємодії. Рекламні покази й кліки з’являться після запуску рекламних місць.</p>
    <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',margin:'16px 0'}}>
      <button className="btn secondary" onClick={onBack}>Повернутися</button>
      <label>Період{' '}<select value={days} onChange={e=>setDays(Number(e.target.value))}>
        <option value={7}>7 днів</option><option value={30}>30 днів</option><option value={90}>90 днів</option>
      </select></label>
      <button className="btn secondary" onClick={load} disabled={loading}>{loading?'Оновлення…':'Оновити статистику'}</button>
    </div>
    {error && <p role="alert" style={{padding:12,borderRadius:10,background:'#fff4e5',color:'#8a4b08'}}>{error}</p>}
    {loading && <p>Завантаження статистики…</p>}
    {!loading && data && <>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,180px),1fr))',gap:12}}>
        {metric('Перегляди сторінок',number(data.page_views),'Page views')}
        {metric('Унікальні сесії',number(data.unique_sessions),'Без постійного ідентифікатора відвідувача')}
        {metric('Перегляди товарів',number(data.product_views),'Product views')}
        {metric('Переходи назовні',number(data.outbound_clicks),'Зовнішні та партнерські')}
        {metric('Партнерські кліки',number(data.affiliate_clicks),'Переходи на Amazon та інші партнерські сайти')}
        {metric('Кліки по кампаніях',number(data.campaign_clicks),'Переходи з конкретних партнерських пропозицій')}
        {metric('Активний час',number(data.active_minutes) + ' хв','Оцінка активності, не тариф для оплати')}
        {metric('Середній активний інтервал',number(data.average_active_seconds) + ' с','За зафіксованими інтервалами')}
        {metric('Рекламні покази',number(data.ad_impressions),'Поки 0: рекламні місця ще не підключені')}
        {metric('Кліки по рекламі',number(data.ad_clicks),'Не використовувати для рахунків до серверної перевірки')}
      </div>
      <div style={{marginTop:24}}>
        <h2>Динаміка за днями</h2>
        {data.daily?.length ? <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:14}}>
            <thead><tr><th style={{textAlign:'left',padding:8}}>Дата</th><th style={{textAlign:'right',padding:8}}>Перегляди</th><th style={{textAlign:'right',padding:8}}>Сесії</th></tr></thead>
            <tbody>{data.daily.slice(-14).map(day=><tr key={day.date}>
              <td style={{padding:8,borderTop:'1px solid var(--line, #e5e7eb)'}}>{new Date(day.date + 'T00:00:00').toLocaleDateString('uk-UA')}</td>
              <td style={{padding:8,textAlign:'right',borderTop:'1px solid var(--line, #e5e7eb)'}}>{number(day.views)}</td>
              <td style={{padding:8,textAlign:'right',borderTop:'1px solid var(--line, #e5e7eb)'}}>{number(day.visitors)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Поки немає даних.</p>}
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,280px),1fr))',gap:18,marginTop:24}}>
        <div><h2>Популярні сторінки</h2>
          {data.top_pages?.length ? data.top_pages.map(item=><div key={item.path} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'9px 0',borderBottom:'1px solid var(--line, #e5e7eb)'}}><span style={{overflowWrap:'anywhere'}}>{item.path}</span><b>{number(item.views)}</b></div>) : <p>Поки немає даних.</p>}
        </div>
        <div><h2>Інтерес до категорій</h2>
          {data.top_categories?.length ? data.top_categories.map(item=><div key={item.category} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'9px 0',borderBottom:'1px solid var(--line, #e5e7eb)'}}><span>{item.category}</span><b>{number(item.events)}</b></div>) : <p>Поки немає даних.</p>}
        </div>
        <div><h2>Партнерські кампанії</h2>
          {data.top_campaigns?.length ? data.top_campaigns.map(item=><div key={item.campaign_id} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'9px 0',borderBottom:'1px solid var(--line, #e5e7eb)'}}><span style={{overflowWrap:'anywhere'}}>{item.title}</span><b>{number(item.clicks)}</b></div>) : <p>Поки немає переходів із кампаній.</p>}
        </div>
      </div>
      <p style={{marginTop:20,fontSize:13,color:'var(--muted, #667085)'}}>Клієнтські події — аналітика, а не підтвердження оплачуваних показів або кліків. Фінансовий облік рекламних кампаній потребуватиме серверної верифікації та захисту від недійсного трафіку.</p>
    </>}
  </section>
}
