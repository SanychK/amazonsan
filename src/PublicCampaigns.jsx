import React, {useEffect, useState} from 'react'

const safeHttps = value => {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export default function PublicCampaigns({supabase}) {
  const [campaigns, setCampaigns] = useState([])

  useEffect(() => {
    let active = true
    const load = async () => {
      if (!supabase) return
      const {data, error} = await supabase
        .from('promo_campaigns')
        .select('id,title,label,description,image_url,target_url,is_sponsored,starts_at,ends_at')
        .eq('is_active', true)
        .order('created_at', {ascending: false})
        .limit(6)
      if (!active || error) return
      const now = Date.now()
      setCampaigns((data || []).filter(item => {
        const start = item.starts_at ? new Date(item.starts_at).getTime() : null
        const end = item.ends_at ? new Date(item.ends_at).getTime() : null
        return (!start || (Number.isFinite(start) && start <= now)) &&
          (!end || (Number.isFinite(end) && end > now))
      }).slice(0, 3))
    }
    load()
    return () => { active = false }
  }, [supabase])

  if (!campaigns.length) return null

  return <section aria-label="Партнерські пропозиції" style={{margin:'18px 0 22px'}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:12}}>
      <div><span className="eyebrow">ПАРТНЕРСЬКІ ПРОПОЗИЦІЇ</span><h2 style={{fontSize:20,margin:'5px 0'}}>Цікаве від партнерів</h2></div>
      <span style={{fontSize:10,color:'#778198'}}>Рекламні матеріали</span>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,230px),1fr))',gap:12}}>
      {campaigns.map(item => {
        const href = safeHttps(item.target_url)
        const image = safeHttps(item.image_url)
        const content = <article style={{height:'100%',minWidth:0,display:'flex',gap:12,padding:13,border:'1px solid #e7ebf2',borderRadius:14,background:'#fff',color:'#253149'}}>
          {image && <img src={image} alt="" loading="lazy" decoding="async" style={{width:88,height:88,flex:'0 0 88px',objectFit:'cover',borderRadius:10,background:'#f2f4f8'}}/>}
          <div style={{minWidth:0,display:'flex',flexDirection:'column',gap:5}}>
            <span style={{fontSize:9,fontWeight:800,letterSpacing:'.6px',color:'#6872c9'}}>{item.is_sponsored ? 'РЕКЛАМА · ' : ''}{item.label}</span>
            <strong style={{fontSize:13,lineHeight:1.35}}>{item.title}</strong>
            {item.description && <span style={{fontSize:11,lineHeight:1.45,color:'#737f93'}}>{item.description}</span>}
            {href && <span style={{fontSize:11,fontWeight:700,color:'#5964ce',marginTop:'auto'}}>Дізнатися більше →</span>}
          </div>
        </article>
        return href
          ? <a key={item.id} href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" data-campaign-id={item.id} style={{display:'block',textDecoration:'none'}}>{content}</a>
          : <div key={item.id}>{content}</div>
      })}
    </div>
  </section>
}
