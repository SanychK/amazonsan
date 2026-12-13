import React, {useEffect, useState} from 'react'

const emptyCampaign = {
  title: '',
  label: '',
  description: '',
  image_url: '',
  target_url: '',
  is_sponsored: true,
  is_active: false,
  starts_at: '',
  ends_at: ''
}

const toLocalDateTime = value => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 16)
}

export default function CampaignManager({supabase, onBack, notify}) {
  const [campaigns, setCampaigns] = useState([])
  const [form, setForm] = useState(emptyCampaign)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadCampaigns = async () => {
    setLoading(true)
    const {data, error: loadError} = await supabase
      .from('promo_campaigns')
      .select('*')
      .order('created_at', {ascending: false})
    if (loadError) {
      setError(loadError.message)
      setCampaigns([])
    } else {
      setError('')
      setCampaigns(data || [])
    }
    setLoading(false)
  }

  useEffect(() => { loadCampaigns() }, [])

  const resetForm = () => {
    setForm(emptyCampaign)
    setEditing(null)
  }

  const saveCampaign = async event => {
    event.preventDefault()
    setError('')
    const title = form.title.trim()
    const label = form.label.trim()
    if (!title || !label) {
      setError('Вкажи назву кампанії та коротку мітку.')
      return
    }
    const safeUrl = value => {
      if (!value.trim()) return null
      try {
        const parsed = new URL(value.trim())
        return parsed.protocol === 'https:' ? parsed.href : null
      } catch {
        return null
      }
    }
    const targetUrl = safeUrl(form.target_url)
    const imageUrl = safeUrl(form.image_url)
    if (form.target_url.trim() && !targetUrl) {
      setError('Посилання кампанії має бути коректним HTTPS-адресом.')
      return
    }
    if (form.image_url.trim() && !imageUrl) {
      setError('Посилання на зображення має бути коректним HTTPS-адресом.')
      return
    }
    const startsAt = form.starts_at ? new Date(form.starts_at) : null
    const endsAt = form.ends_at ? new Date(form.ends_at) : null
    if (startsAt && endsAt && startsAt >= endsAt) {
      setError('Дата завершення має бути пізніше дати початку.')
      return
    }
    const payload = {
      title,
      label,
      description: form.description.trim() || null,
      image_url: imageUrl,
      target_url: targetUrl,
      is_sponsored: Boolean(form.is_sponsored),
      is_active: Boolean(form.is_active),
      starts_at: startsAt?.toISOString() || null,
      ends_at: endsAt?.toISOString() || null
    }
    setSaving(true)
    const query = editing
      ? supabase.from('promo_campaigns').update(payload).eq('id', editing)
      : supabase.from('promo_campaigns').insert({...payload, created_by: (await supabase.auth.getUser()).data.user?.id || null})
    const {error: saveError} = await query
    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    notify(editing ? 'Кампанію оновлено.' : 'Кампанію створено.')
    resetForm()
    await loadCampaigns()
  }

  const editCampaign = campaign => {
    setEditing(campaign.id)
    setForm({
      title: campaign.title || '',
      label: campaign.label || '',
      description: campaign.description || '',
      image_url: campaign.image_url || '',
      target_url: campaign.target_url || '',
      is_sponsored: Boolean(campaign.is_sponsored),
      is_active: Boolean(campaign.is_active),
      starts_at: toLocalDateTime(campaign.starts_at),
      ends_at: toLocalDateTime(campaign.ends_at)
    })
    window.scrollTo({top: 0, behavior: 'smooth'})
  }

  const deleteCampaign = async id => {
    if (!window.confirm('Видалити цю рекламну кампанію?')) return
    const {error: deleteError} = await supabase.from('promo_campaigns').delete().eq('id', id)
    if (deleteError) setError(deleteError.message)
    else {
      notify('Кампанію видалено.')
      await loadCampaigns()
      if (editing === id) resetForm()
    }
  }

  const fieldStyle = {width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid var(--line, #d9dee8)', borderRadius: 10, background: 'var(--surface, #fff)', color: 'inherit', font: 'inherit'}
  const gridStyle = {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 14}

  return <section className="account-page">
    <span className="eyebrow">AMAZONSAN · ДОХІД</span>
    <h1>Монетизація та рекламні кампанії</h1>
    <p>Створюй і керуй промокампаніями. Активні кампанії з коректним періодом показу з’являються на головній сторінці в блоці партнерських пропозицій. Покази та кліки поки не є оплачуваними подіями — для фінансового обліку потрібна окрема серверна перевірка.</p>
    <button className="btn secondary" onClick={onBack}>Повернутися до каталогу</button>

    <form onSubmit={saveCampaign} style={{marginTop: 22, padding: 18, border: '1px solid var(--line, #d9dee8)', borderRadius: 16, background: 'var(--surface, #fff)'}}>
      <h2 style={{marginTop: 0}}>{editing ? 'Редагувати кампанію' : 'Нова кампанія'}</h2>
      <div style={gridStyle}>
        <label>Назва кампанії
          <input required maxLength={120} style={fieldStyle} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Наприклад, Літня добірка"/>
        </label>
        <label>Коротка мітка
          <input required maxLength={60} style={fieldStyle} value={form.label} onChange={e=>setForm({...form,label:e.target.value})} placeholder="Реклама / Партнерська пропозиція"/>
        </label>
        <label>Посилання призначення (HTTPS)
          <input type="url" style={fieldStyle} value={form.target_url} onChange={e=>setForm({...form,target_url:e.target.value})} placeholder="https://..."/>
        </label>
        <label>Посилання на зображення (HTTPS)
          <input type="url" style={fieldStyle} value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://..."/>
        </label>
        <label>Початок показу
          <input type="datetime-local" style={fieldStyle} value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/>
        </label>
        <label>Завершення показу
          <input type="datetime-local" style={fieldStyle} value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/>
        </label>
      </div>
      <label style={{display:'block',marginTop:14}}>Опис
        <textarea rows={3} maxLength={500} style={{...fieldStyle,resize:'vertical'}} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Короткий опис пропозиції"/>
      </label>
      <div style={{display:'flex',gap:18,flexWrap:'wrap',margin:'16px 0'}}>
        <label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={form.is_sponsored} onChange={e=>setForm({...form,is_sponsored:e.target.checked})}/> Позначити як спонсорську</label>
        <label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={form.is_active} onChange={e=>setForm({...form,is_active:e.target.checked})}/> Активна кампанія</label>
      </div>
      {error && <p role="alert" style={{color:'#b42318'}}>{error}</p>}
      <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
        <button className="btn primary" type="submit" disabled={saving}>{saving ? 'Збереження…' : editing ? 'Зберегти зміни' : 'Створити кампанію'}</button>
        {editing && <button className="btn secondary" type="button" onClick={resetForm}>Скасувати редагування</button>}
      </div>
    </form>

    <div style={{marginTop:24}}>
      <h2>Кампанії ({campaigns.length})</h2>
      {loading ? <p>Завантаження…</p> : campaigns.length ? <div className="inquiry-list">
        {campaigns.map(campaign=><article className="inquiry-card" key={campaign.id}>
          <div style={{minWidth:0,flex:1}}>
            <b>{campaign.title}</b>
            <small>{campaign.label} · {campaign.is_sponsored ? 'Спонсорська' : 'Звичайна'} · {campaign.is_active ? 'Активна' : 'Вимкнена'}</small>
            {campaign.description && <p>{campaign.description}</p>}
            {campaign.target_url && <small><a href={campaign.target_url} target="_blank" rel="noreferrer">Відкрити посилання</a></small>}
            {(campaign.starts_at || campaign.ends_at) && <small>Період: {campaign.starts_at ? new Date(campaign.starts_at).toLocaleString('uk-UA') : 'без початку'} — {campaign.ends_at ? new Date(campaign.ends_at).toLocaleString('uk-UA') : 'без завершення'}</small>}
          </div>
          <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
            <button className="btn secondary small" onClick={()=>editCampaign(campaign)}>Редагувати</button>
            <button className="btn secondary small" onClick={()=>deleteCampaign(campaign.id)}>Видалити</button>
          </div>
        </article>)}
      </div> : <p>Кампаній ще немає.</p>}
    </div>
  </section>
}
