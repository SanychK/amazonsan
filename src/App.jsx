import React, {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react'
import {Search, Heart, UserRound, Menu, X, Bell, SlidersHorizontal, Plus, Pencil, Trash2, Upload, Download, LogOut, Settings, Sparkles, Package, ChevronRight, ExternalLink, ImagePlus, ShieldCheck, LayoutGrid, Clock3, Star, Mail, Lock, Eye, EyeOff, Check, Info, Smartphone, House, Shirt, HeartPulse, Dumbbell, CarFront, Baby, Puzzle, Wrench, PawPrint, BriefcaseBusiness, Coffee, Music2, Sprout, Gem, Luggage, Store, Shapes} from 'lucide-react'
import {categories, demoProducts} from './data'
import {supabase, configured} from './supabase'
const AIStudio = lazy(() => import('./AIStudio.jsx'))

const money = n => n == null || n === '' ? '—' : new Intl.NumberFormat('uk-UA',{style:'currency',currency:'UAH',maximumFractionDigits:0}).format(Number(n))
const emptyForm = {title:'',brand:'',model:'',category:categories[0].name,subcategory:'',price_uah:'',original_price_uah:'',price_usd:'',description:'',image_url:'',amazon_url:'',sku:'',specs:'',is_new:true,is_popular:false,is_best_seller:false,is_recommended:false,is_exclusive:false,is_editor_pick:false,is_deal_of_day:false,stock_status:'in_stock',stock_quantity:'',status:'published'}
const inferCatalogPlacement = value => {
  const s=String(value||'').toLocaleLowerCase('uk-UA');
  const rules=[
    [/навуш|headphone|earbud|headset|колонк|speaker|мікрофон|microphone|саундбар|soundbar|підсилювач|аудіоінтерфейс/,'Електроніка','Телевізори та аудіо'],
    [/смартфон|iphone|телефон|чохол для телефону|захисне скло|galaxy s|pixel phone/,'Електроніка','Смартфони та аксесуари'],
    [/ноутбук|laptop|macbook|комп’ютер|компьютер|системний блок|моноблок/,'Електроніка','Комп’ютери та ноутбуки'],
    [/планшет|ipad|електронна книга|e-reader/,'Електроніка','Планшети та електронні книги'],
    [/телевізор|телевізій|tv\b|проєктор/,'Електроніка','Телевізори та аудіо'],
    [/фотоапарат|камера|camera|об’єктив|відеокамер/,'Електроніка','Фото та відео'],
    [/роутер|маршрутизатор|mesh|модем|мережевий адаптер/,'Електроніка','Мережеве обладнання'],
    [/розумн.*дім|smart home|розумна розет|датчик руху|відеодзвінок/,'Електроніка','Розумний дім'],
    [/ігров.*миша|ігров.*клавіатур|геймпад|консол|ігров.*гарнітур/,'Електроніка','Ігрова техніка'],
    [/кабел|адаптер|перехідник|usb hub/,'Електроніка','Кабелі та адаптери'],
    [/дрил|шуруповерт|шурупокрут|перфоратор|болгарк|шліфувальник|лобзик|електропил/,'Інструменти','Електроінструменти'],
    [/викрут|плоскогуб|молоток|гайковий ключ|ручний інструмент/,'Інструменти','Ручні інструменти'],
    [/мультиметр|далекомір|штангенциркул|вимірювальн/,'Інструменти','Вимірювальні прилади'],
    [/кавовар|кавомашин|блендер|міксер|мультивар|аерогрил|тостер|чайник|кухонн.*комбайн/,'Дім і кухня','Кухонна техніка'],
    [/пилосос|робот.*пилосос|парова швабра|пароочисник/,'Дім і кухня','Прибирання'],
    [/ламп|світильник|люстр|led стріч|нічник/,'Дім і кухня','Освітлення'],
    [/посуд|сковорід|каструл|тарілк|чашк|келих/,'Дім і кухня','Посуд'],
    [/фен|стайлер|плойк|випрямляч|електробритв|епілятор/,'Краса та догляд','Електроприлади краси'],
    [/крем|сироватк|маск.*облич|очищенн.*облич|догляд.*облич/,'Краса та догляд','Догляд за обличчям'],
    [/шампун|кондиціонер для волос|маск.*волос|догляд.*волос/,'Краса та догляд','Догляд за волоссям'],
    [/кросів|черевик|туфл|сандал|взуття/,'Одяг і взуття','Взуття'],
    [/рюкзак|валіз|дорожня сумк|чемодан/,'Багаж і подорожі','Рюкзаки'],
    [/годинник|smartwatch|смартгодинник/,'Ювелірні вироби','Годинники'],
    [/велосипед|велошолом|велосипедн/,'Спорт і туризм','Велотовари'],
    [/гантел|фітнес|тренажер|йога|еспандер/,'Спорт і туризм','Фітнес'],
    [/намет|спальник|туристичн|кемпінг/,'Спорт і туризм','Туризм і кемпінг'],
    [/іграшк|конструктор|ляльк|пазл/,'Іграшки та хобі','Конструктори'],
    [/корм для собак|корм для котів|лежанка для|нашийник для|іграшка для котів|іграшка для собак/,'Товари для тварин','Для собак'],
    [/дитяч.*коляск|підгуз|пляшечк.*дит|товар.*немовля/,'Дитячі товари','Товари для немовлят'],
    [/ручк|зошит|блокнот|канцеляр|папір/,'Офіс і канцелярія','Канцелярія'],
    [/мікроскоп|телескоп|синтезатор|гітар|музичн.*інструмент/,'Музика','Музичні інструменти'],
    [/насіння|добрив|полив|садов.*інструмент|газонокосар/,'Сад і город','Садовий інструмент']
  ];
  const match=rules.find(([re])=>re.test(s));
  return match?{category:match[1],subcategory:match[2]}:{category:'Інше',subcategory:'Інші товари'};
};
const normalizeSearchText = value => String(value || '')
  .toLocaleLowerCase('uk-UA')
  .normalize('NFC')
  .replace(/[’'`]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim()
const searchableProductText = product => [
  product?.title,
  product?.description,
  product?.brand,
  product?.model,
  product?.sku
].filter(Boolean).join(' ')
const SEARCH_SYNONYM_GROUPS = [
  ['лампа', 'люстра', 'світильник', 'бра', 'нічник'],
  ['плойка', 'стайлер', 'випрямляч'],
  ['пилосос', 'порохотяг']
].map(group => group.map(normalizeSearchText))

const matchesProductSearch = (product, words) => {
  if (!words.length) return true
  const tokens = normalizeSearchText(searchableProductText(product)).split(/\s+/).filter(Boolean)
  return words.every(word => {
    const synonymGroup = SEARCH_SYNONYM_GROUPS.find(group => group.some(term => term === word || term.startsWith(word) || word.startsWith(term)))
    const candidates = synonymGroup || [word]
    return tokens.some(token => candidates.some(candidate => token.startsWith(candidate)))
  })
}
const categoryIcons = {
  'Електроніка': Smartphone,
  'Дім і кухня': House,
  'Одяг і взуття': Shirt,
  'Краса та догляд': Sparkles,
  'Здоров’я': HeartPulse,
  'Спорт і туризм': Dumbbell,
  'Автотовари': CarFront,
  'Дитячі товари': Baby,
  'Іграшки та хобі': Puzzle,
  'Інструменти': Wrench,
  'Товари для тварин': PawPrint,
  'Офіс і канцелярія': BriefcaseBusiness,
  'Продукти та напої': Coffee,
  'Музика': Music2,
  'Сад і город': Sprout,
  'Ювелірні вироби': Gem,
  'Багаж і подорожі': Luggage,
  'Товари для бізнесу': Store,
  'Інше': Shapes
}
const CategoryIcon = ({name, size = 20}) => {
  const Icon = categoryIcons[name] || Package
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true"/>
}
function App(){
 const [products,setProducts]=useState(configured?[]:demoProducts),[catalogError,setCatalogError]=useState(''),[stockFilter,setStockFilter]=useState('all'),[session,setSession]=useState(null),[profile,setProfile]=useState(null)
 const [favorites,setFavorites]=useState([]),[query,setQuery]=useState(''),[category,setCategory]=useState('Усі категорії'),[subcategory,setSubcategory]=useState('Усі підкатегорії')
 const [sort,setSort]=useState('new'),[onlyFav,setOnlyFav]=useState(false),[view,setViewState]=useState('catalog'),[selected,setSelected]=useState(null),[selectedImageIndex,setSelectedImageIndex]=useState(0)
 const navigationSnapshot=(overrides={})=>({amazonsan:true,amazonsanView:view,amazonsanCategory:category,amazonsanSubcategory:subcategory,amazonsanCategoryFocus:categoryFocus,amazonsanQuery:query,amazonsanOnlyFav:onlyFav,amazonsanOnlyNew:onlyNew,amazonsanBudgetCap:budgetCap,amazonsanStockFilter:stockFilter,amazonsanSort:sort,...overrides})
 const pushNavigation=(overrides={})=>{const state=navigationSnapshot(overrides);try{sessionStorage.setItem('amazonsan_navigation',JSON.stringify(state))}catch{}window.history.pushState(state,'',window.location.pathname+window.location.search+window.location.hash);return state}
 const setView=next=>{const target=typeof next==='function'?next(view):next;if(target===view)return;pushNavigation({amazonsanView:target});setViewState(target)}
 const [authOpen,setAuthOpen]=useState(()=>location.hash==='#owner'),[authMode,setAuthMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[authError,setAuthError]=useState(''),[recoveryBusy,setRecoveryBusy]=useState(false)
 const [adminOpen,setAdminOpen]=useState(false),[editing,setEditing]=useState(null),[form,setForm]=useState(emptyForm),[notice,setNotice]=useState(''),[loading,setLoading]=useState(false),[stockHistory,setStockHistory]=useState([])
 const [aiModel,setAiModel]=useState('')
 const [aiPurpose,setAiPurpose]=useState('')
 const [aiBusy,setAiBusy]=useState(false)
 const [aiError,setAiError]=useState('')
 const [sidebar,setSidebar]=useState(false)
const [categoryMenuOpen,setCategoryMenuOpen]=useState(false),[showPassword,setShowPassword]=useState(false),[settingsOpen,setSettingsOpen]=useState(false),[siteIcon,setSiteIcon]=useState('/favicon.svg')
 const [inquiryOpen,setInquiryOpen]=useState(false),[inquiryForm,setInquiryForm]=useState({name:'',contact:'',message:''}),[inquiryBusy,setInquiryBusy]=useState(false),[inquiries,setInquiries]=useState([]),[inquiryTrap,setInquiryTrap]=useState('')
  const [unreadInquiries,setUnreadInquiries]=useState(0)
  const [productReviews,setProductReviews]=useState([])
  const [reviewForm,setReviewForm]=useState({rating:5,text:''})
  const [reviewBusy,setReviewBusy]=useState(false)
  const [adminReviews,setAdminReviews]=useState([])
  const [priceTracking,setPriceTracking]=useState(false)
  const [priceNotifications,setPriceNotifications]=useState([])
  const [unreadPriceNotifications,setUnreadPriceNotifications]=useState(0)
  const [heroIndex,setHeroIndex]=useState(0)
const [heroPaused,setHeroPaused]=useState(false)
  const [searchFocused,setSearchFocused]=useState(false)
  const [searchHistory,setSearchHistory]=useState(()=>{try{const value=JSON.parse(localStorage.getItem('amazonsan_search_history')||'[]');return Array.isArray(value)?value.filter(x=>typeof x==='string').slice(0,8):[]}catch{return []}})
  const carouselDragStart=useRef(null)
  const suppressCarouselClick=useRef(false)
 const [categoryFocus,setCategoryFocus]=useState(false),[onlyNew,setOnlyNew]=useState(false)
 const [expandedCategory,setExpandedCategory]=useState('')
 const [compare,setCompare]=useState([]),[compareOpen,setCompareOpen]=useState(false),[recentlyViewed,setRecentlyViewed]=useState(()=>{try{return JSON.parse(localStorage.getItem('amazonsan_recent')||'[]')}catch{return []}}),[smartFinder,setSmartFinder]=useState(false),[finderBudget,setFinderBudget]=useState(''),[budgetCap,setBudgetCap]=useState(''),[finderNeed,setFinderNeed]=useState(''),[finderFeature,setFinderFeature]=useState(''),[featureSettings,setFeatureSettings]=useState(()=>{try{return {...{new:true,bestsellers:true,deals:true,recommendations:true,recent:true,smart:true,editorPick:true,dealOfDay:true},...JSON.parse(localStorage.getItem('amazonsan_sections')||'{}')}}catch{return {new:true,bestsellers:true,deals:true,recommendations:true,recent:true,smart:true,editorPick:true,dealOfDay:true}}})
 const isAdmin=Boolean(profile?.is_admin)
 const notify = s => {setNotice(s); window.setTimeout(()=>setNotice(''),4200)}
 useEffect(()=>{
   if(!configured) return
   supabase.auth.getSession().then(({data})=>setSession(data.session))
   const {data:{subscription}}=supabase.auth.onAuthStateChange((event,s)=>{setSession(s);if(event==='PASSWORD_RECOVERY'){setAuthMode('update-password');setAuthOpen(true);setAuthError('')}})
   return ()=>subscription.unsubscribe()
 },[])
 useEffect(()=>{
  if(!configured||!isAdmin||!session?.user?.id)return
  const seenKey=`amazonsan_inquiries_seen_${session.user.id}`
  const getSeenAt=()=>localStorage.getItem(seenKey)||'1970-01-01T00:00:00.000Z'
  let active=true
  const refreshUnread=async()=>{
    const {count,error}=await supabase.from('product_inquiries').select('id',{count:'exact',head:true}).gt('created_at',getSeenAt())
    if(active&&!error)setUnreadInquiries(count||0)
  }
  refreshUnread()
  const timer=window.setInterval(refreshUnread,15000)
  const channel=supabase.channel(`amazonsan-inquiries-${session.user.id}`)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'product_inquiries'},refreshUnread)
    .subscribe()
  return ()=>{
    active=false
    window.clearInterval(timer)
    supabase.removeChannel(channel)
  }
 },[isAdmin,session?.user?.id])
 useEffect(()=>{
  if(!configured) return
  const loadCatalog=async()=>{
    if(!session){
      setProfile(null)
      setFavorites([])
      const {data,error}=await supabase
        .from('products')
        .select('*')
        .eq('status','published')
        .order('created_at',{ascending:false})

      if(error){console.error('AMAZONSAN catalog load error:',error);setProducts([]);setCatalogError(error.message||'Невідома помилка Supabase');notify(`Помилка каталогу: ${error.message}`)}
      else if(data){setCatalogError('');setProducts(data)}
      return
    }

    const [p,f]=await Promise.all([
      supabase.from('profiles')
        .select('*')
        .eq('id',session.user.id)
        .maybeSingle(),

      supabase.from('favorites')
        .select('product_id')
        .eq('user_id',session.user.id)
    ])

    const nextProfile=p.data||null

    setProfile(nextProfile)
    setFavorites((f.data||[]).map(x=>x.product_id))

    let productQuery=supabase
      .from('products')
      .select('*')
      .order('created_at',{ascending:false})

    if(!nextProfile?.is_admin){
      productQuery=productQuery.eq('status','published')
    }

    const {data,error}=await productQuery

    if(error){console.error('AMAZONSAN catalog load error:',error);setProducts([]);setCatalogError(error.message||'Невідома помилка Supabase');notify(`Помилка каталогу: ${error.message}`)}
    else if(data){setCatalogError('');setProducts(data)}
  }

  try{loadCatalog().catch(error=>{console.error('AMAZONSAN catalog unexpected error:',error);notify(`Помилка каталогу: ${error.message||error}`)})}catch(error){console.error('AMAZONSAN catalog unexpected error:',error);notify(`Помилка каталогу: ${error.message||error}`)}
},[session])
 useEffect(()=>{
  const syncProductFromUrl=event=>{
    let state=event?.state||window.history.state||{}
    if(!state.amazonsan){
      try{state=JSON.parse(sessionStorage.getItem('amazonsan_navigation')||'{}')}catch{state={}}
    }
    if(state.amazonsan){
      setViewState(state.amazonsanView||'catalog')
      setCategory(state.amazonsanCategory||'Усі категорії')
      setSubcategory(state.amazonsanSubcategory||'Усі підкатегорії')
      setCategoryFocus(Boolean(state.amazonsanCategoryFocus))
      setQuery(state.amazonsanQuery||'')
      setOnlyFav(Boolean(state.amazonsanOnlyFav))
      setOnlyNew(Boolean(state.amazonsanOnlyNew))
      setBudgetCap(state.amazonsanBudgetCap||'')
      setStockFilter(state.amazonsanStockFilter||'all')
      setSort(state.amazonsanSort||'new')
      if(!window.history.state?.amazonsan)window.history.replaceState(state,'',window.location.href)
    }
    const match=window.location.pathname.match(/^\/product\/([0-9a-f-]{36})\/?$/i)
    if(!match){
      setSelected(null)
      return
    }
    const product=products.find(p=>String(p.id).toLowerCase()===match[1].toLowerCase())
    if(product){
      setSelectedImageIndex(0)
      setSelected(product)
    }
  }

  if(!window.history.state?.amazonsan){
    let savedState=null
    try{savedState=JSON.parse(sessionStorage.getItem('amazonsan_navigation')||'null')}catch{}
    window.history.replaceState(savedState?.amazonsan?savedState:navigationSnapshot(),'',window.location.href)
  }
  syncProductFromUrl()
  window.addEventListener('popstate',syncProductFromUrl)
  return ()=>window.removeEventListener('popstate',syncProductFromUrl)
 },[products])
 useEffect(()=>{
  const productRoute=window.location.pathname.match(/^\/product\/([0-9a-f-]{36})\/?$/i)
  if(productRoute&&!selected)return

  const canonicalBase=document.head.querySelector('link[rel="canonical"]')?.href
  const siteUrl=canonicalBase?new URL(canonicalBase,window.location.origin).origin:window.location.origin
  const isProduct=Boolean(selected?.id)
  const pageUrl=isProduct?`${siteUrl}/product/${selected.id}`:`${siteUrl}/`
  const homeTitle='Товари з Amazon в Україні — каталог AMAZONSAN (Амазонсан)'
  const homeDescription='Товари з Amazon в Україні в каталозі AMAZONSAN (Амазонсан): електроніка, техніка, товари для дому, одяг, аксесуари, інструменти, спорт та інші категорії. Переглядайте описи й характеристики та звертайтеся щодо товарів.'
  const productDescription=String(selected?.description||`Перегляньте ${selected?.title||'товар'} у каталозі AMAZONSAN.`).replace(/\s+/g,' ').trim().slice(0,300)
  const title=isProduct?`${String(selected.title||'Товар').slice(0,65)} | AMAZONSAN`:homeTitle
  const description=isProduct?productDescription:homeDescription
  const image=isProduct?(selected.image_urls?.[0]||selected.image_url||`${siteUrl}/favicon.svg`):`${siteUrl}/favicon.svg`

  document.title=title
  const setMeta=(selector,attribute,value)=>{
    let node=document.head.querySelector(selector)
    if(!node){node=document.createElement('meta');document.head.appendChild(node)}
    node.setAttribute(attribute,value)
  }
  setMeta('meta[name="description"]','name','description')
  document.head.querySelector('meta[name="description"]').content=description
  setMeta('meta[property="og:title"]','property','og:title')
  document.head.querySelector('meta[property="og:title"]').content=title
  setMeta('meta[property="og:description"]','property','og:description')
  document.head.querySelector('meta[property="og:description"]').content=description
  setMeta('meta[property="og:url"]','property','og:url')
  document.head.querySelector('meta[property="og:url"]').content=pageUrl
  setMeta('meta[property="og:type"]','property','og:type')
  document.head.querySelector('meta[property="og:type"]').content=isProduct?'product':'website'
  setMeta('meta[property="og:image"]','property','og:image')
  document.head.querySelector('meta[property="og:image"]').content=image
  setMeta('meta[name="twitter:card"]','name','twitter:card')
  document.head.querySelector('meta[name="twitter:card"]').content=isProduct?'summary_large_image':'summary'
  setMeta('meta[name="twitter:title"]','name','twitter:title')
  document.head.querySelector('meta[name="twitter:title"]').content=title
  setMeta('meta[name="twitter:description"]','name','twitter:description')
  document.head.querySelector('meta[name="twitter:description"]').content=description
  setMeta('meta[name="twitter:image"]','name','twitter:image')
  document.head.querySelector('meta[name="twitter:image"]').content=image

  let canonical=document.head.querySelector('link[rel="canonical"]')
  if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical)}
  canonical.href=pageUrl

  const serverProductSchema=document.getElementById('amazonsan-server-product-schema')
  const currentProductPath=window.location.pathname.replace(/\/$/,'')
  if(serverProductSchema&&isProduct&&currentProductPath===`/product/${selected.id}`)return
  if(serverProductSchema)serverProductSchema.remove()
  const oldProductSchema=document.getElementById('amazonsan-product-schema')
  if(oldProductSchema)oldProductSchema.remove()
  if(isProduct){
    const schema={
      '@context':'https://schema.org',
      '@type':'Product',
      name:selected.title,
      description:productDescription,
      image:[...(selected.image_urls||[]),selected.image_url].filter((url,index,all)=>url&&all.indexOf(url)===index),
      url:pageUrl,
      category:[selected.category,selected.subcategory].filter(Boolean).join(' / ')
    }
    if(selected.brand)schema.brand={'@type':'Brand',name:selected.brand}
    if(selected.model)schema.model=selected.model
    if(selected.sku)schema.sku=selected.sku
    const price=Number(selected.price_uah)
    if(Number.isFinite(price)&&price>0){
      const availability=selected.stock_status==='out_of_stock'?'https://schema.org/OutOfStock':selected.stock_status==='in_stock'?'https://schema.org/InStock':null
      schema.offers={
        '@type':'Offer',
        priceCurrency:'UAH',
        price:price.toFixed(2),
        url:pageUrl,
        ...(availability?{availability}:{})
      }
    }
    const script=document.createElement('script')
    script.id='amazonsan-product-schema'
    script.type='application/ld+json'
    script.textContent=JSON.stringify(schema)
    document.head.appendChild(script)
  }
 },[selected])
 useEffect(()=>{
  if(!configured||!selected?.id)return
  let active=true
  const loadProductExtras=async()=>{
    const reviewsResult=await supabase.from('product_reviews').select('*').eq('product_id',selected.id).eq('is_approved',true).order('created_at',{ascending:false})
    if(active&&!reviewsResult.error)setProductReviews(reviewsResult.data||[])
    if(session?.user?.id){
      const alertResult=await supabase.from('product_alerts').select('id').eq('product_id',selected.id).eq('user_id',session.user.id).eq('alert_type','price_drop').maybeSingle()
      if(active)setPriceTracking(Boolean(alertResult.data))
    }else if(active)setPriceTracking(false)
  }
  loadProductExtras()
  return ()=>{active=false}
 },[selected?.id,session?.user?.id])

 useEffect(()=>{
  if(!configured||!session?.user?.id){setUnreadPriceNotifications(0);return}
  let active=true
  const refreshPriceUnread=async()=>{
    const {count,error}=await supabase.from('product_price_notifications').select('id',{count:'exact',head:true}).eq('user_id',session.user.id).eq('is_read',false)
    if(active&&!error)setUnreadPriceNotifications(count||0)
  }
  refreshPriceUnread()
  const timer=window.setInterval(refreshPriceUnread,30000)
  return ()=>{active=false;window.clearInterval(timer)}
 },[session?.user?.id])

 const reloadProducts=async()=>{
   if(!configured)return
   const {data,error}=await supabase.from('products').select('*').order('created_at',{ascending:false})
   if(error)notify(error.message); else setProducts(data||[])
 }
 const visible=useMemo(()=>{
   let arr=products.filter(p=>p.status==='published'||isAdmin)
   if(category!=='Усі категорії')arr=arr.filter(p=>p.category===category)
   if(subcategory!=='Усі підкатегорії')arr=arr.filter(p=>p.subcategory===subcategory)
   if(onlyNew)arr=arr.filter(p=>p.is_new)
   if(budgetCap)arr=arr.filter(p=>p.price_uah!=null&&Number(p.price_uah)<=Number(budgetCap))
   if(stockFilter!=='all')arr=arr.filter(p=>(p.stock_status||'in_stock')===stockFilter)
   if(onlyFav)arr=arr.filter(p=>favorites.includes(p.id))
   if(query.trim()){
  const words=normalizeSearchText(query).split(/\s+/).filter(Boolean)
  arr=arr.filter(p=>matchesProductSearch(p,words))
}
   if(sort==='priceUp')arr.sort((a,b)=>(a.price_uah||0)-(b.price_uah||0))
   if(sort==='priceDown')arr.sort((a,b)=>(b.price_uah||0)-(a.price_uah||0))
   if(sort==='name')arr.sort((a,b)=>a.title.localeCompare(b.title,'uk'))
   if(sort==='new')arr.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))
   if(sort==='best')arr.sort((a,b)=>Number(!!b.is_best_seller)-Number(!!a.is_best_seller))
   return arr
 },[products,category,subcategory,onlyFav,onlyNew,favorites,query,sort,isAdmin,budgetCap,stockFilter])
 const publishedProducts=useMemo(()=>products.filter(p=>p.status==='published'||isAdmin),[products,isAdmin])
 const heroProducts=useMemo(()=>{
   const featured=publishedProducts.filter(p=>p.is_recommended||p.is_best_seller||p.is_editor_pick||p.is_new)
   const source=featured.length?featured:publishedProducts
   return [...source].sort((a,b)=>{
     const score=p=>Number(!!p.is_recommended)*3+Number(!!p.is_best_seller)*2+Number(!!p.is_editor_pick)
     return score(b)-score(a)||new Date(b.created_at||0)-new Date(a.created_at||0)
   }).slice(0,8)
 },[publishedProducts])
 useEffect(()=>{
   if(view!=='catalog'||query.trim()||categoryFocus||heroProducts.length<2||heroPaused)return
   const timer=window.setInterval(()=>{
     if(document.visibilityState==='visible')setHeroIndex(index=>(index+1)%heroProducts.length)
   },4000)
   return ()=>window.clearInterval(timer)
 },[view,query,categoryFocus,heroProducts.length,heroPaused])
 const brandGroups=useMemo(()=>{
   const grouped=new Map()
   publishedProducts.forEach(p=>{
     const brand=String(p.brand||'').trim()
     if(brand)grouped.set(brand,[...(grouped.get(brand)||[]),p])
   })
   return [...grouped.entries()].sort((a,b)=>b[1].length-a[1].length).slice(0,8)
 },[publishedProducts])
 const runSearch=value=>{
   const term=String(value||'').trim()
   setQuery(term)
   setCategory('Усі категорії')
   setSubcategory('Усі підкатегорії')
   setOnlyFav(false)
   setOnlyNew(false)
   setCategoryFocus(false)
   setBudgetCap('')
   setStockFilter('all')
   setView('catalog')
   setSearchFocused(false)
   if(term)setSearchHistory(old=>{
     const next=[term,...old.filter(item=>String(item).toLowerCase()!==term.toLowerCase())].slice(0,8)
     localStorage.setItem('amazonsan_search_history',JSON.stringify(next))
     return next
   })
 }
 const searchSuggestions=useMemo(()=>{
   const term=query.trim().toLocaleLowerCase('uk-UA')
   if(!term)return searchHistory.slice(0,6).map(label=>({type:'Історія',label,action:()=>runSearch(label)}))
      const normalizedTerm=normalizeSearchText(term).split(/\s+/).filter(Boolean)
   const productMatches=publishedProducts.filter(p=>matchesProductSearch(p,normalizedTerm))
     .map(p=>({type:'Товар',label:p.title,action:()=>{setSearchFocused(false);openProduct(p)}}))
   return productMatches
 },[query,searchHistory,publishedProducts])
 const openProduct=p=>{
  if(!p?.id)return

  const productUrl=`/product/${p.id}`
  if(window.location.pathname!==productUrl){
    const state={...navigationSnapshot(),amazonsanView:view,productId:p.id};try{sessionStorage.setItem('amazonsan_navigation',JSON.stringify(state))}catch{}window.history.pushState(state,'',productUrl)
  }

  setSelectedImageIndex(0)
  setSelected(p)
  setRecentlyViewed(old=>{
    const next=[p.id,...old.filter(id=>id!==p.id)].slice(0,8)
    localStorage.setItem('amazonsan_recent',JSON.stringify(next))
    return next
  })
 }
 const closeProduct=()=>{
  if(window.location.pathname.startsWith('/product/')){
    const state={...navigationSnapshot(),amazonsanView:view};try{sessionStorage.setItem('amazonsan_navigation',JSON.stringify(state))}catch{}window.history.replaceState(state,'','/')
  }
  setSelected(null)
  setSelectedImageIndex(0)
 }
 const copyProductLink=async()=>{
  if(!selected?.id)return
  const link=`${window.location.origin}/product/${selected.id}`
  try{
    await navigator.clipboard.writeText(link)
    notify('Посилання на товар скопійовано.')
  }catch{
    notify('Не вдалося скопіювати посилання. Спробуй ще раз.')
  }
 }
 const toggleCompare=id=>setCompare(old=>old.includes(id)?old.filter(x=>x!==id):old.length<4?[...old,id]:(notify('Можна порівняти до 4 товарів.'),old))
 const toggleFeature=k=>setFeatureSettings(old=>{const next={...old,[k]:!old[k]};localStorage.setItem('amazonsan_sections',JSON.stringify(next));return next})
 const toggleFavorite=async id=>{
   if(!session){setAuthOpen(true);notify('Увійди, щоб зберігати товари в обраному.');return}
   const previous=favorites
   const wasFavorite=favorites.includes(id)
   const next=wasFavorite?favorites.filter(x=>x!==id):[...favorites,id]
   setFavorites(next)
   if(!configured)return
   const result=wasFavorite
     ?await supabase.from('favorites').delete().eq('user_id',session.user.id).eq('product_id',id)
     :await supabase.from('favorites').insert({user_id:session.user.id,product_id:id})
   if(result.error){
     setFavorites(previous)
     notify('Не вдалося оновити обране. Спробуй ще раз.')
   }
 }
 const deleteProduct=async id=>{
  if(!isAdmin){
    notify('Видалення доступне лише адміністратору.')
    return
  }

  const product=products.find(p=>p.id===id)
  if(!product)return

  if(!window.confirm(`Видалити товар «${product.title}»? Цю дію не можна скасувати.`))return

  setLoading(true)

  const {data:deletedRows,error}=await supabase
    .from('products')
    .delete()
    .eq('id',id)
    .select('id')

  setLoading(false)

  if(error||!deletedRows?.length){
    notify('Не вдалося підтвердити видалення товару. Перевір права доступу в Supabase.')
    return
  }

  setProducts(current=>current.filter(p=>p.id!==id))
  setFavorites(current=>current.filter(x=>x!==id))
  setCompare(current=>current.filter(x=>x!==id))

  if(selected?.id===id)closeProduct()

  notify('Товар успішно видалено.')
}
 const saveProduct=async()=>{
   if(!form.title.trim()){notify('Вкажи назву товару.');return}
   if(!configured){notify('Для збереження товарів налаштуй Supabase за інструкцією в README.');return}
   setLoading(true)
   const payload={
  ...form,
  image_urls:form.image_urls?.length?form.image_urls:(form.image_url?[form.image_url]:[]),
  image_url:form.image_urls?.[0]||form.image_url||null,
  price_uah:form.price_uah===''?null:Number(form.price_uah),
  original_price_uah:form.original_price_uah===''?null:Number(form.original_price_uah),
  price_usd:form.price_usd===''?null:Number(form.price_usd),
  stock_quantity:form.stock_quantity===''||form.stock_quantity==null?null:Number(form.stock_quantity),
  specs:form.specs?form.specs.split('\n').filter(Boolean):[],
  created_by:session.user.id
}
   let result
   if(editing) result=await supabase.from('products').update(payload).eq('id',editing)
   else result=await supabase.from('products').insert(payload)
   setLoading(false)
   if(result.error){notify(result.error.message);return}
   setAdminOpen(false);setEditing(null);setForm(emptyForm);await reloadProducts();notify('Товар збережено.')
 }
 const startEdit=p=>{
  setStockHistory([])
  supabase.from('product_stock_movements').select('previous_quantity,new_quantity,changed_at,product_title').eq('product_id',p.id).order('changed_at',{ascending:false}).limit(10).then(({data,error})=>{if(!error)setStockHistory(data||[])})
  const images=Array.isArray(p.image_urls)&&p.image_urls.length
    ?p.image_urls
    :p.image_url?[p.image_url]:[]

  setEditing(p.id)
  setAiModel(p.model||'')
  setAiPurpose('')
  setAiError('')
  setForm({
    ...emptyForm,
    ...p,
    image_urls:images,
    image_url:images[0]||'',
    price_uah:p.price_uah??'',
    original_price_uah:p.original_price_uah??'',
    price_usd:p.price_usd??'',
    specs:Array.isArray(p.specs)?p.specs.join('\n'):p.specs||''
  })
  setAdminOpen(true)
}
 const signIn=async()=>{
   setAuthError('')
   if(!configured){setAuthError('Вхід власника стане доступним після підключення Supabase.');return}
   const {error}=await supabase.auth.signInWithPassword({email,password})
   if(error)setAuthError(error.message);else{setAuthOpen(false);setPassword('');notify('Вхід виконано.')}
 }
 const recoverAdminPassword=async()=>{
   setAuthError('')
   if(!configured){setAuthError('Сервіс відновлення тимчасово недоступний.');return}
   if(!email.trim()){setAuthError('Спочатку введіть email адміністратора.');return}
   setRecoveryBusy(true)
   const {data,error}=await supabase.functions.invoke('admin-password-recovery',{body:{email:email.trim()}})
   setRecoveryBusy(false)
   if(error){setAuthError('Не вдалося надіслати лист. Перевірте email або спробуйте пізніше.');return}
   setAuthError(data?.message||'Якщо адреса належить адміністратору, лист із посиланням для відновлення буде надіслано.')
 }
 const signUp=async()=>{
   setAuthError('')
   if(!configured){setAuthError('Реєстрація стане доступною після підключення Supabase.');return}
   if(!email.trim()||password.length<6){setAuthError('Вкажіть email і пароль щонайменше з 6 символів.');return}
   const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:location.origin}})
   if(error){setAuthError(error.message);return}
   if(data.session){setAuthOpen(false);setPassword('');notify('Реєстрацію завершено. Вітаємо в AMAZONSAN!')}
   else{setAuthError('Майже готово! Перевірте пошту та підтвердьте email, щоб увійти.')}
 }
  const updatePassword=async()=>{setAuthError('');if(password.length<6){setAuthError('Новий пароль має містити щонайменше 6 символів.');return}const {error}=await supabase.auth.updateUser({password});if(error)setAuthError(error.message);else{setAuthOpen(false);setAuthMode('login');setPassword('');notify('Пароль успішно змінено.')}}
 const googleLogin=async()=>{if(!configured){setAuthError('Спочатку підключи Supabase.');return}const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin}});if(error)setAuthError(error.message)}
 const signOut=async()=>{if(configured)await supabase.auth.signOut();setView('catalog');notify('Ти вийшов з акаунта.')}
 const uploadImage=async files=>{
  if(!configured||!session){
    notify('Для завантаження фото потрібне підключення Supabase та вхід.')
    return
  }

  const selectedFiles=Array.from(files||[])
  if(!selectedFiles.length)return

  const allowedTypes=new Set(['image/jpeg','image/png','image/webp'])
  const maxSize=20*1024*1024
  const invalidFile=selectedFiles.find(file=>!allowedTypes.has(file.type)||file.size>maxSize)
  if(invalidFile){
    notify(!allowedTypes.has(invalidFile.type)
      ?'Підтримуються лише фото у форматах JPG, PNG та WebP.'
      :'Розмір одного фото не може перевищувати 20 МБ.')
    return
  }

  const uploadedUrls=[]

  for(const file of selectedFiles){
    const ext=file.name.split('.').pop()?.toLowerCase()||'jpg'
    const path=`${session.user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`

    const {error}=await supabase.storage.from('product-images').upload(path,file,{upsert:false})

    if(error){
      notify(error.message)
      return
    }
    const {data}=supabase.storage.from('product-images').getPublicUrl(path)
    uploadedUrls.push(data.publicUrl)
  }
  setForm(current=>{
    const existing=current.image_urls?.length
      ? current.image_urls
      : current.image_url?[current.image_url]:[]
    const images=[...existing,...uploadedUrls]
    return {...current,image_urls:images,image_url:images[0]||''}
  })
  notify(`Завантажено фото: ${uploadedUrls.length}`)
}
 const exportJSON=()=>{const blob=new Blob([JSON.stringify(products,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='amazonsan-products.json';a.click();URL.revokeObjectURL(a.href)}
 const importJSON=async file=>{
   if(!configured||!isAdmin){notify('Імпорт доступний адміністратору після підключення бази.');return}
   try{const rows=JSON.parse(await file.text());if(!Array.isArray(rows))throw Error('Очікується JSON-масив товарів');const clean=rows.map(({id,created_at,...p})=>({...p,created_by:session.user.id}));const {error}=await supabase.from('products').insert(clean);if(error)throw error;await reloadProducts();notify('Імпорт завершено.')}catch(e){notify('Помилка імпорту: '+e.message)}
 }
 const setField=(k,v)=>setForm(f=>({...f,[k]:v}))

 const getProductImages=current=>current.image_urls?.length?current.image_urls:current.image_url?[current.image_url]:[]
 const moveProductImage=(from,to)=>setForm(current=>{
   const images=getProductImages(current)
   if(to<0||to>=images.length||from===to)return current
   const next=[...images]
   const [item]=next.splice(from,1)
   next.splice(to,0,item)
   return {...current,image_urls:next,image_url:next[0]||''}
 })
 const makeProductImageMain=index=>setForm(current=>{
   const images=getProductImages(current)
   if(index<0||index>=images.length)return current
   const next=[...images]
   const [main]=next.splice(index,1)
   next.unshift(main)
   return {...current,image_urls:next,image_url:next[0]||''}
 })


const generateAiDescription = async () => {
  if (!isAdmin || !session?.access_token) {
    setAiError('Увійди в акаунт адміністратора.')
    return
  }

  if (!form.title.trim()) {
    setAiError('Спочатку введи назву товару.')
    return
  }

  setAiBusy(true)
  setAiError('')

  try {
    const response = await fetch('/api/ai-description', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        title: form.title
      })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Не вдалося створити картку товару.')
    }

    if (!data.description?.trim()) {
      throw new Error('AI не зміг підготувати опис товару.')
    }

    setField('description', data.description.trim())

    if (typeof data.brand === 'string') {
      setField('brand', data.brand)
    }

    if (typeof data.model === 'string') {
      setField('model', data.model)
      setAiModel(data.model)
    }

    if (typeof data.purpose === 'string') {
      setAiPurpose(data.purpose)
    }

    if (typeof data.specs === 'string') {
      setField('specs', data.specs)
    }

    if (typeof data.category === 'string') {
      setField('category', data.category)
    }

    if (typeof data.subcategory === 'string') {
      setField('subcategory', data.subcategory)
    }

    if (typeof data.sku === 'string') {
      setField('sku', data.sku)
    }

    if (typeof data.amazon_url === 'string') {
      setField('amazon_url', data.amazon_url)
    }

    notify(
      data.searchUsed
        ? 'Картку створено з використанням пошуку в інтернеті. Перевір дані перед збереженням.'
        : 'Картку створено в резервному режимі без пошуку. Перевір дані перед збереженням.'
    )

  } catch (error) {
    setAiError(error.message || 'Помилка AI-помічника. Спробуй ще раз.')
  } finally {
    setAiBusy(false)
  }
}

  const sendInquiry=async()=>{
   if(!selected)return
   const phoneDigits=inquiryForm.contact.replace(/\D/g,'')
   if(!inquiryForm.name.trim()||phoneDigits.length<7||phoneDigits.length>15){notify('Заповни ім’я та введи номер телефону: від 7 до 15 цифр, у будь-якому форматі.');return}
   if(!configured){notify('Форма звернень запрацює після підключення Supabase.');return}
   setInquiryBusy(true)
   try{
     const response=await fetch('/api/submit-inquiry',{
       method:'POST',
       headers:{'Content-Type':'application/json'},
       body:JSON.stringify({
         productId:selected.id,
         productTitle:selected.title,
         priceUah:selected.price_uah??null,
         customerName:inquiryForm.name.trim(),
         customerContact:inquiryForm.contact.trim(),
         message:inquiryForm.message.trim(),
         company:inquiryTrap
       })
     })
     const result=await response.json().catch(()=>({}))
     if(!response.ok||!result.ok){
       notify(result.error||'Не вдалося надіслати звернення. Спробуй ще раз.')
       return
     }
     setInquiryOpen(false)
     setInquiryForm({name:'',contact:'',message:''})
     setInquiryTrap('')
     closeProduct()
     notify(result.emailSent?'Звернення надіслано. Тобі надійде лист на пошту. Дякуємо!':result.emailStatus==='not_configured'?'Звернення збережено в адмінпанелі, але поштове сповіщення не налаштоване.':result.emailStatus==='failed'?'Звернення збережено в адмінпанелі, але лист не вдалося доставити. Перевір налаштування пошти.':'Звернення збережено в адмінпанелі.')
   }catch{
     notify('Не вдалося зв’язатися із сервером. Спробуй ще раз.')
   }finally{
     setInquiryBusy(false)
   }
 }
 const openInquiries=async()=>{
   if(!isAdmin||!configured)return
   const {data,error}=await supabase.from('product_inquiries').select('*').order('created_at',{ascending:false})
   if(error){notify('Не вдалося завантажити звернення: '+error.message);return}
   const latestCreatedAt=(data||[]).reduce((latest,item)=>item.created_at&&item.created_at>latest?item.created_at:latest,'')
   localStorage.setItem(`amazonsan_inquiries_seen_${session.user.id}`,latestCreatedAt||new Date().toISOString())
   setUnreadInquiries(0)
   setInquiries(data||[]);setView('inquiries')
 }
 const updateInquiryStatus=async(id,status)=>{
   const {error}=await supabase.from('product_inquiries').update({status}).eq('id',id)
   if(error){notify('Не вдалося оновити статус.');return}
   setInquiries(rows=>rows.map(row=>row.id===id?{...row,status}:row))
 }
 const deleteInquiry=async(id)=>{
   if(!isAdmin||!window.confirm('Видалити це звернення? Цю дію не можна скасувати.'))return
   const {data:deletedRows,error}=await supabase.from('product_inquiries').delete().eq('id',id).select('id')
   if(error||!deletedRows?.length){notify('Не вдалося підтвердити видалення звернення. Перевір права доступу в Supabase.');return}
   setInquiries(rows=>rows.filter(row=>row.id!==id))
   notify('Звернення видалено.')
 }

 const submitReview=async()=>{
   if(!session?.user?.id){setAuthOpen(true);notify('Увійди в акаунт, щоб залишити відгук.');return}
   if(!selected?.id||!configured)return
   setReviewBusy(true)
   const displayName=session.user.user_metadata?.name||session.user.email?.split('@')[0]||'Користувач'
   const {error}=await supabase.from('product_reviews').insert({
     product_id:selected.id,user_id:session.user.id,display_name:displayName,
     rating:reviewForm.rating,review_text:reviewForm.text.trim()||null,
     verified_purchase:false,is_approved:false
   })
   setReviewBusy(false)
   if(error){
     notify(error.code==='23505'?'Ти вже залишав відгук на цей товар.':'Не вдалося надіслати відгук. Перевір підключення та спробуй ще раз.')
     return
   }
   setReviewForm({rating:5,text:''})
   notify('Дякуємо! Відгук надіслано на перевірку адміністратору.')
 }

 const togglePriceTracking=async()=>{
   if(!session?.user?.id){setAuthOpen(true);notify('Увійди в акаунт, щоб стежити за ціною.');return}
   if(!selected?.id||!configured)return
   if(priceTracking){
     const {error}=await supabase.from('product_alerts').delete().eq('product_id',selected.id).eq('user_id',session.user.id).eq('alert_type','price_drop')
     if(error){notify('Не вдалося вимкнути стеження за ціною.');return}
     setPriceTracking(false);notify('Стеження за ціною вимкнено.');return
   }
   const {error}=await supabase.from('product_alerts').insert({
     product_id:selected.id,user_id:session.user.id,email:session.user.email,
     alert_type:'price_drop',target_price_uah:null,is_active:true
   })
   if(error){notify('Не вдалося увімкнути сповіщення. Перевір міграцію Supabase.');return}
   setPriceTracking(true);notify('Стеження увімкнено. Повідомимо в акаунті, коли ціна знизиться.')
 }

 const openPriceNotifications=async()=>{
   if(!session?.user?.id){setAuthOpen(true);return}
   const {data,error}=await supabase.from('product_price_notifications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(100)
   if(error){notify('Не вдалося завантажити сповіщення про ціни. Перевір міграцію Supabase.');return}
   setPriceNotifications(data||[])
   setUnreadPriceNotifications(0)
   await supabase.from('product_price_notifications').update({is_read:true}).eq('user_id',session.user.id).eq('is_read',false)
   setView('price-alerts')
 }

 const loadAdminReviews=async()=>{
   if(!isAdmin||!configured)return
   const {data,error}=await supabase.from('product_reviews').select('*, products(title)').order('created_at',{ascending:false})
   if(error){notify('Не вдалося завантажити відгуки: '+error.message);return}
   setAdminReviews(data||[])
   setView('reviews-admin')
 }
 const moderateReview=async(id,approved)=>{
   if(!isAdmin)return
   const {error}=approved
     ?await supabase.from('product_reviews').update({is_approved:true}).eq('id',id)
     :await supabase.from('product_reviews').delete().eq('id',id)
   if(error){notify('Не вдалося змінити статус відгуку.');return}
   setAdminReviews(rows=>rows.filter(row=>row.id!==id))
   notify(approved?'Відгук опубліковано.':'Відгук відхилено та видалено.')
 }
 const deletePublishedReview=async(id)=>{
   if(!isAdmin)return
   if(!window.confirm('Видалити цей опублікований відгук? Його більше не буде видно на сайті.'))return
   const {data,error}=await supabase.from('product_reviews').delete().eq('id',id).select('id')
   if(error||!data?.length){notify('Не вдалося видалити відгук. Перевір права адміністратора в Supabase.');return}
   setAdminReviews(rows=>rows.filter(row=>row.id!==id))
   setProductReviews(rows=>rows.filter(row=>row.id!==id))
   notify('Опублікований відгук видалено.')
 }

 const currentSubs=categories.find(c=>c.name===category)?.subs||[]
 const openHeroCategory = name => {
  const next={amazonsanCategory:name,amazonsanSubcategory:'Усі підкатегорії',amazonsanCategoryFocus:true,amazonsanOnlyFav:false,amazonsanOnlyNew:false,amazonsanQuery:'',amazonsanBudgetCap:'',amazonsanStockFilter:'all',amazonsanSort:'new',amazonsanView:'catalog'}
  pushNavigation(next)
  setCategory(name)
  setCategoryFocus(true)
  setSubcategory('Усі підкатегорії')
  setOnlyFav(false)
  setOnlyNew(false)
  setQuery('')
  setBudgetCap('')
  setStockFilter('all')
  setSort('new')
  setViewState('catalog')
  closeProduct()
  setSidebar(false)
  setCategoryMenuOpen(false)
  window.scrollTo({top:0,behavior:'smooth'})
}
 const heroTiles = [
   {name:'Усі категорії',left:2.5,top:49.3,width:15.0,height:11.3},
   {name:'Електроніка',left:18.8,top:49.3,width:14.9,height:11.3},
   {name:'Дім і кухня',left:34.8,top:49.3,width:14.6,height:11.3},
   {name:'Одяг і взуття',left:50.6,top:49.3,width:14.7,height:11.3},
   {name:'Краса та догляд',left:66.5,top:49.3,width:14.9,height:11.3},
   {name:'Здоров’я',left:82.6,top:49.3,width:14.9,height:11.3},
   {name:'Спорт і туризм',left:2.5,top:62.0,width:15.0,height:11.1},
   {name:'Автотовари',left:18.8,top:62.0,width:14.9,height:11.1},
   {name:'Дитячі товари',left:34.8,top:62.0,width:14.6,height:11.1},
   {name:'Іграшки та хобі',left:50.6,top:62.0,width:14.7,height:11.1},
   {name:'Інструменти',left:66.5,top:62.0,width:14.9,height:11.1},
   {name:'Товари для тварин',left:82.6,top:62.0,width:14.9,height:11.1},
   {name:'Офіс і канцелярія',left:2.5,top:74.5,width:15.0,height:11.0},
   {name:'Продукти та напої',left:18.8,top:74.5,width:14.9,height:11.0},
   {name:'Музика',left:34.8,top:74.5,width:14.6,height:11.0},
   {name:'Сад і город',left:50.6,top:74.5,width:14.7,height:11.0},
   {name:'Ювелірні вироби',left:66.5,top:74.5,width:14.9,height:11.0},
   {name:'Багаж і подорожі',left:82.6,top:74.5,width:14.9,height:11.0},
   {name:'Товари для бізнесу',left:2.5,top:86.6,width:15.0,height:11.0},
   {name:'Інше',left:18.8,top:86.6,width:14.9,height:11.0},
 ]
 const adminForm=<div className="modal wide" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">КЕРУВАННЯ КАТАЛОГОМ</span><h2>{editing?'Редагувати товар':'Додати товар'}</h2></div><button className="icon-btn" onClick={()=>setAdminOpen(false)}><X/></button></div>
   <div className="form-grid">
    <label className="full">Назва товару<input value={form.title} onChange={e=>setField('title',e.target.value)} placeholder="Наприклад, бездротові навушники"/></label>
    
<div className="full">
  <button type="button" className="btn secondary" onClick={generateAiDescription} disabled={aiBusy}>
    <Sparkles size={16}/>
    {aiBusy ? 'Створюю опис…' : 'Створити картку товару'}
  </button>

  {aiError && <p className="error">{aiError}</p>}

  <p className="muted">
    
AI використовує лише введені дані. Не вигадує характеристики, бренд, модель або комплектацію. Якщо інформації недостатньо, повідомить про це. Перед збереженням перевір результат.
  </p>

  <label className="full">
    Опис
    <textarea
      rows="5"
      value={form.description || ''}
      onChange={e => setField('description', e.target.value)}
      placeholder="Тут з’явиться перевірений опис товару. За потреби доповни його самостійно."
    />
  </label>
</div>
    <label>Категорія<select value={form.category} onChange={e=>{setField('category',e.target.value);setField('subcategory','')}}>{categories.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></label>
    <label>Підкатегорія<select value={form.subcategory} onChange={e=>setField('subcategory',e.target.value)}><option value="">Оберіть підкатегорію</option>{(categories.find(c=>c.name===form.category)?.subs||[]).map(s=><option key={s} value={s}>{s}</option>)}</select></label>
    <label>Ціна, грн<input type="number" min="0" value={form.price_uah} onChange={e=>setField('price_uah',e.target.value)}/></label>
    <label>Ціна Amazon, USD<input type="number" min="0" step="0.01" value={form.price_usd} onChange={e=>setField('price_usd',e.target.value)}/></label>
    <label>Стара ціна, грн<input type="number" min="0" value={form.original_price_uah||''} onChange={e=>setField('original_price_uah',e.target.value)}/></label>
    <label>Наявність<select value={form.stock_status||'in_stock'} onChange={e=>setField('stock_status',e.target.value)}><option value="in_stock">В наявності</option><option value="out_of_stock">Немає в наявності</option></select></label>
    <label>Кількість на складі<input type="number" min="0" step="1" value={form.stock_quantity??''} onChange={e=>setField('stock_quantity',e.target.value)} placeholder="Не вказано"/><small className="muted">Залиш порожнім, якщо точна кількість невідома. Наявність не змінюється автоматично.</small></label>
    {editing&&<div className="full"><b>Історія зміни залишку</b>{stockHistory.length?<div className="stock-history-list">{stockHistory.map((item,index)=><div className="stock-history-item" key={`${item.changed_at}-${index}`}><span>{item.previous_quantity==null?'—':item.previous_quantity} → {item.new_quantity==null?'—':item.new_quantity} шт.</span><small>{new Date(item.changed_at).toLocaleString('uk-UA')}</small></div>)}</div>:<p className="muted">Змін залишку ще не зафіксовано.</p>}</div>}
    <label className="full">URL зображення<input value={form.image_url||''} onChange={e=>setField('image_url',e.target.value)} placeholder="https://..."/></label>
    <label className="full upload-label"><ImagePlus size={17}/> Завантажити фото з пристрою<input type="file" accept="image/*" multiple onChange={e=>{uploadImage(e.target.files);e.target.value=''}}/></label>
    <div className="full admin-image-previews">
      {(form.image_urls?.length?form.image_urls:form.image_url?[form.image_url]:[]).map((url,index)=>(
      <div className={`admin-image-preview ${index===0?'is-main':''}`} key={`${url}-${index}`}>
        <img src={url} alt={`Фото ${index+1}`}/>
        <button className="admin-image-delete" type="button" onClick={()=>{
          setForm(current=>{
            const images=getProductImages(current)
            const next=images.filter((_,i)=>i!==index)
            return {...current,image_urls:next,image_url:next[0]||''}
          })
        }} title="Видалити фото" aria-label={`Видалити фото ${index+1}`}>
          <X size={15}/>
        </button>
        <div className="admin-image-order">
          <button type="button" onClick={()=>moveProductImage(index,index-1)} disabled={index===0} title="Перемістити ліворуч" aria-label="Перемістити фото ліворуч">←</button>
          <button type="button" onClick={()=>moveProductImage(index,index+1)} disabled={index===(form.image_urls?.length||1)-1} title="Перемістити праворуч" aria-label="Перемістити фото праворуч">→</button>
        </div>
        {index===0?<span className="admin-image-main-label">★ Головне фото</span>:<button className="admin-image-make-main" type="button" onClick={()=>makeProductImageMain(index)}>Зробити головним</button>}
      </div>
    ))}
  </div>
    <label className="full">Посилання на товар Amazon<input value={form.amazon_url||''} onChange={e=>setField('amazon_url',e.target.value)} placeholder="https://www.amazon.com/..."/></label>
    <label>Бренд<input value={form.brand||''} onChange={e=>setField('brand',e.target.value)} placeholder="Наприклад, Sony"/></label>
<label>Модель товару<input value={form.model||''} onChange={e=>{setField('model',e.target.value);setAiModel(e.target.value)}} placeholder="Наприклад, WH-1000XM5"/></label>

<label className="full">Призначення товару (для AI)<textarea rows="2" value={aiPurpose} onChange={e=>setAiPurpose(e.target.value)} placeholder="Для чого призначений товар і кому буде корисний"/></label>

    <label className="full">Характеристики (кожна з нового рядка)<textarea rows="3" value={form.specs||''} onChange={e=>setField('specs',e.target.value)} placeholder="Колір: чорний&#10;Підключення: Bluetooth"/></label>
    <label>Артикул / SKU<input value={form.sku||''} onChange={e=>setField('sku',e.target.value)}/></label>
    <label>Статус<select value={form.status||'published'} onChange={e=>setField('status',e.target.value)}><option value="published">Опубліковано</option><option value="draft">Чернетка</option></select></label>
    <div className="checks full"><label><input type="checkbox" checked={!!form.is_new} onChange={e=>setField('is_new',e.target.checked)}/> Новинка</label><label><input type="checkbox" checked={!!form.is_popular} onChange={e=>setField('is_popular',e.target.checked)}/> Популярний</label><label><input type="checkbox" checked={!!form.is_best_seller} onChange={e=>setField('is_best_seller',e.target.checked)}/> Хіт продажів</label><label><input type="checkbox" checked={!!form.is_recommended} onChange={e=>setField('is_recommended',e.target.checked)}/> Рекомендуємо</label><label><input type="checkbox" checked={!!form.is_exclusive} onChange={e=>setField('is_exclusive',e.target.checked)}/> Ексклюзив</label><label><input type="checkbox" checked={!!form.is_editor_pick} onChange={e=>setField('is_editor_pick',e.target.checked)}/> Вибір редакції</label><label><input type="checkbox" checked={!!form.is_deal_of_day} onChange={e=>setField('is_deal_of_day',e.target.checked)}/> Товар дня</label></div>
   </div><div className="modal-actions"><button className="btn secondary" onClick={()=>setAdminOpen(false)}>Скасувати</button><button className="btn primary" onClick={saveProduct} disabled={loading}>{loading?'Збереження…':'Зберегти товар'}</button></div></div>
 return <div className="app-shell">
  <header className="topbar"><div className="site-welcome-note" style={{width:"100%",boxSizing:"border-box",margin:0,padding:"9px 18px",textAlign:"center",fontSize:13,lineHeight:1.5,background:"#080d1c",border:0,color:"#f3f6ff"}}><span style={{color:"#f3f6ff",fontWeight:600}}>Щиро вітаю вас на AMAZONSAN! Мене звати Олександр, я власник цього каталогу.</span>{" "}<span style={{color:"#f3f6ff",fontWeight:600}}>На всі товари можливий торг — запропонуйте свою ціну! Щоб обговорити знижку, наявність та умови отримання, оберіть товар і натисніть «Зв’язатися з власником». Дякую за вашу довіру!</span></div><div className="top-inner"><button className="mobile-menu icon-btn" onClick={()=>setSidebar(!sidebar)}><Menu/></button><button className="brand" onClick={()=>{
  setView('catalog')
  closeProduct()
  setCategory('Усі категорії')
  setSubcategory('Усі підкатегорії')
  setQuery('')
  setOnlyFav(false)
  setOnlyNew(false)
  setBudgetCap('')
  setStockFilter('all')
  setCategoryFocus(false)
  window.scrollTo({top:0,behavior:'smooth'})
}}><img className="brand-logo-image" src="/favicon.svg" alt="Логотип AMAZONSAN"/><span>amazonsan<small>КАТАЛОГ ТОВАРІВ</small></span></button>
   <div className="search-wrap">
    <div className="searchbox"><Search size={19}/><input
      value={query}
      onFocus={()=>setSearchFocused(true)}
      onBlur={()=>window.setTimeout(()=>setSearchFocused(false),160)}
      onKeyDown={e=>{if(e.key==='Enter')runSearch(query);if(e.key==='Escape')setSearchFocused(false)}}
      onChange={e=>{setQuery(e.target.value);setView('catalog');setCategoryFocus(false);setOnlyNew(false);if(e.target.value.trim()){setCategory('Усі категорії');setSubcategory('Усі підкатегорії');setOnlyFav(false);setBudgetCap('');setStockFilter('all')}}}
      placeholder="Знайти товар, категорію або бренд..."
      aria-label="Пошук товарів"
    />
      <button type="button" className="search-submit" onMouseDown={e=>e.preventDefault()} onClick={()=>runSearch(query)} aria-label="Шукати"><Search size={17}/></button>
    </div>
    {searchFocused&&(query.trim()||searchHistory.length>0)&&<div className="search-suggestions">
      {query.trim()&&searchSuggestions.length===0?<p>Нічого не знайдено. Натисни Enter, щоб переглянути результати.</p>:searchSuggestions.map((item,i)=><button key={`${item.type}-${item.label}-${i}`} onMouseDown={e=>e.preventDefault()} onClick={item.action}><Search size={14}/><span>{item.label}</span><small>{item.type}</small></button>)}
      {!query.trim()&&searchHistory.length>0&&<button className="clear-search-history" onMouseDown={e=>e.preventDefault()} onClick={()=>{setSearchHistory([]);localStorage.removeItem('amazonsan_search_history')}}>Очистити історію пошуку</button>}
    </div>}
   </div>
   <div className="top-actions"><button className={`icon-btn ${onlyFav?'active':''}`} onClick={()=>{setOnlyFav(!onlyFav);setOnlyNew(false);setCategoryFocus(false);setView('catalog')}} title="Обране"><Heart/><span className="count">{favorites.length}</span></button>{session&&<button className={`notification-btn ${unreadPriceNotifications>0?'has-unread':''}`} onClick={openPriceNotifications} title="Сповіщення про ціни" aria-label="Сповіщення про ціни"><Bell size={19}/>{unreadPriceNotifications>0&&<span className="notification-count">{unreadPriceNotifications>99?'99+':unreadPriceNotifications}</span>}</button>}{isAdmin&&<button className={`notification-btn ${unreadInquiries>0?'has-unread':''}`} onClick={openInquiries} title={unreadInquiries>0?`Нові звернення: ${unreadInquiries}`:'Звернення'} aria-label={unreadInquiries>0?`Нові звернення: ${unreadInquiries}`:'Звернення'}><Mail size={19}/>{unreadInquiries>0&&<span className="notification-count">{unreadInquiries>99?'99+':unreadInquiries}</span>}</button>}<button className="account-btn" onClick={()=>session?setView('account'):(setAuthMode('login'),setAuthError(''),setAuthOpen(true))}><UserRound size={18}/><span>{session?'Мій акаунт':'Вхід / Реєстрація'}</span></button></div>
  </div></header>
  <div className="layout">
   <aside className={`sidebar ${sidebar?'open':''}`}><div className="side-head"><span>КАТАЛОГ</span><button className="mobile-menu icon-btn" onClick={()=>setSidebar(false)}><X/></button></div>
    <button className={`cat-link ${category==='Усі категорії'?'selected':''}`} onClick={()=>openHeroCategory('Усі категорії')}><LayoutGrid size={17}/> Усі категорії</button>
{categories.map(c=><div key={c.name}><button className={`cat-link ${category===c.name?'selected':''}`} onClick={()=>{setExpandedCategory(expandedCategory===c.name?'':c.name);openHeroCategory(c.name)}}><span className="cat-icon"><CategoryIcon name={c.name} size={18}/></span>{c.name}<ChevronRight size={14} className="cat-arrow"/></button>{expandedCategory===c.name&&<div className="subcats">{c.subs.map(s=><button className={subcategory===s?'sub-active':''} onClick={()=>{pushNavigation({amazonsanView:'catalog',amazonsanCategory:c.name,amazonsanSubcategory:s,amazonsanCategoryFocus:true,amazonsanOnlyFav:false,amazonsanOnlyNew:false,amazonsanQuery:'',amazonsanBudgetCap:'',amazonsanStockFilter:'all'});setCategory(c.name);setSubcategory(s);setCategoryFocus(true);setOnlyFav(false);setOnlyNew(false);setQuery('');setViewState('catalog');closeProduct();setSidebar(false);setCategoryMenuOpen(false);window.scrollTo({top:0,behavior:'smooth'})}}>{s}</button>)}</div>}</div>)}
    <div className="sidebar-bottom"><div className="mini-note"><Sparkles size={16}/><b>Знаходь цікаве</b><p>Каталог корисних товарів з Amazon в одному місці.</p></div><span>© 2026 amazonsan</span></div>
   </aside>
   <main className={`main ${categoryFocus?'category-focus':''}`}>
    {view==='catalog'&&<>
{!query.trim() && <>
<section className="engage-toolbar">
        <button className="engage-chip" onClick={()=>setSmartFinder(true)}><Sparkles size={17}/> Розумний підбір товару</button>
      <button
  className="engage-chip"
  onClick={() => {
    if (compare.length === 0) {
      window.alert('Поки що немає товарів для порівняння. Спочатку додай товари до порівняння.')
      return
    }
    setCompareOpen(open => !open)
    window.scrollTo({top: 0, behavior: 'smooth'})
  }}
>
  Порівняння <b>{compare.length}</b>
</button>
        <button className="engage-chip" onClick={()=>{setOnlyFav(true);setOnlyNew(false);setCategoryFocus(false);setView('catalog')}}><Heart size={16}/> Список бажань</button>
      </section>
{compare.length>0&&compareOpen&&<section className="compare-panel"><div className="section-head"><div><span className="eyebrow">ПОРІВНЯННЯ</span><h2>Обрані для порівняння ({compare.length}/4)</h2></div><button className="btn secondary small" onClick={()=>setCompare([])}>Очистити</button></div><div className="compare-grid">{compare.map(id=>products.find(p=>p.id===id)).filter(Boolean).map(p=><div key={p.id}><a className="compare-product-link" href={`/product/${p.id}`} aria-label={`Переглянути ${p.title}`}><div className="compare-product-image">{(p.image_urls?.[0]||p.image_url)?<img src={p.image_urls?.[0]||p.image_url} alt={p.title} loading="lazy" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.parentElement.classList.add("is-empty")}}/>:<div className="image-placeholder"><Package size={32}/></div>}</div></a><a className="compare-product-title" href={`/product/${p.id}`}>{p.title}</a><span>{money(p.price_uah)}</span><span>{p.stock_status==='out_of_stock'?'Немає в наявності':'В наявності'}</span><button onClick={()=>toggleCompare(p.id)}>Прибрати</button></div>)}</div></section>}
<section className="home-hero-carousel" aria-label="Рекомендовані товари AMAZONSAN">
  <div className="home-hero-heading">
    <div><span className="eyebrow">ВІДКРИВАЙ · ОБИРАЙ · ЗБЕРІГАЙ</span><h1>Знайди те, що <em>потрібно саме зараз</em></h1><p>Актуальні товари, цікаві знахідки та добірки AMAZONSAN — перегортай карусель і відкривай своє.</p></div>
  </div>
  {heroProducts.length>0?<div className="hero-carousel-stage"
    onMouseEnter={()=>setHeroPaused(true)}
    onMouseLeave={()=>setHeroPaused(false)}                       
    onPointerDown={e=>{
      setHeroPaused(true);
      carouselDragStart.current=e.clientX;
      suppressCarouselClick.current=false;
    }}
    onPointerUp={e=>{
      if(carouselDragStart.current!==null){
        const delta=e.clientX-carouselDragStart.current;
        if(Math.abs(delta)>45&&heroProducts.length>1){
          suppressCarouselClick.current=true;
          setHeroIndex(i=>(i+(delta<0?1:-1)+heroProducts.length)%heroProducts.length);
        }
        carouselDragStart.current=null;
      }
      setHeroPaused(false);
    }}
    onPointerCancel={()=>{
      carouselDragStart.current=null;
      setHeroPaused(false);
    }}
    onClickCapture={e=>{if(suppressCarouselClick.current){e.preventDefault();e.stopPropagation();suppressCarouselClick.current=false}}}
    style={{touchAction:'pan-y',cursor:'grab'}}
  >
    <button className="hero-carousel-arrow prev" onClick={()=>setHeroIndex(i=>(i-1+heroProducts.length)%heroProducts.length)} aria-label="Попередній товар"><ChevronRight/></button>
    {heroProducts.map((p,i)=><article key={p.id} className={`hero-feature-card ${i===(heroIndex%heroProducts.length)?'active':''}`} aria-hidden={i!==(heroIndex%heroProducts.length)}>
      <a href={`/product/${p.id}`} className="hero-feature-image" onPointerDown={e=>e.stopPropagation()} onClick={e=>{if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();e.stopPropagation();setSelectedImageIndex(0);openProduct(p)}} aria-label={`Відкрити товар ${p.title}`}>{(p.image_urls?.[0]||p.image_url)?<img src={p.image_urls?.[0]||p.image_url} alt={p.title}/>:<Package size={54}/>}{p.stock_status==='out_of_stock'&&<span className="hero-soldout-overlay">Немає в наявності</span>}</a>
      <div className="hero-feature-copy"><span className="eyebrow">{p.is_best_seller?'ХІТ ПРОДАЖІВ':p.is_editor_pick?'ВИБІР AMAZONSAN':p.is_recommended?'РЕКОМЕНДУЄМО':p.is_new?'ЩОЙНО ДОДАНО':'РЕКОМЕНДОВАНЕ'}</span><h2><a href={`/product/${p.id}`} onClick={e=>{if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();e.stopPropagation();setSelectedImageIndex(0);openProduct(p)}}>{p.title}</a></h2><p>{p.description||'Переглянь характеристики та детальну інформацію про товар.'}</p><div className="hero-feature-bottom"><b>{money(p.price_uah)}</b><a href={`/product/${p.id}`} className="btn primary hero-detail-button" onPointerDown={e=>e.stopPropagation()} onClick={e=>{if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();e.stopPropagation();setSelectedImageIndex(0);openProduct(p)}}>Детальніше <ChevronRight size={16}/></a></div></div>
    </article>)}
    <button className="hero-carousel-arrow next" onClick={()=>setHeroIndex(i=>(i+1)%heroProducts.length)} aria-label="Наступний товар"><ChevronRight/></button>
    <div className="hero-carousel-dots">{heroProducts.map((p,i)=><button key={p.id} className={i===(heroIndex%heroProducts.length)?'active':''} onClick={()=>setHeroIndex(i)} aria-label={`Показати товар ${i+1}`}/>)}</div>
  </div>:<div className="hero-empty"><Package/><b>Каталог наповнюється</b><span>Нові товари з’являться тут після додавання.</span></div>}
</section>


      <div className="future-stats">
        <div><span>КАТАЛОГ</span><strong>{publishedProducts.length.toLocaleString('uk-UA')}</strong><small>товарів у базі</small></div>
        <div><span>КАТЕГОРІЇ</span><strong>{categories.length}</strong><small>напрямів покупок</small></div>
        <div><span>ОБРАНЕ</span><strong>{favorites.length}</strong><small>збережених товарів</small></div>
        <div><span>НОВИНКИ</span><strong>{products.filter(p=>p.is_new && (p.status==='published'||isAdmin)).length}</strong><small>свіжих надходжень</small></div>
      </div>

<section className="home-section category-showcase">
  <div className="section-head"><div><span className="eyebrow">ЗНАЙДИ СВІЙ НАПРЯМ</span><h2>Популярні категорії</h2><p>Обирай категорію та переходь до відповідних товарів</p></div></div>
  <div className="category-tiles">
    {categories.map(c=>{const count=publishedProducts.filter(p=>p.category===c.name).length;return <button key={c.name} className="category-tile" onClick={()=>openHeroCategory(c.name)}><span className="category-tile-icon"><CategoryIcon name={c.name} size={25}/></span><b>{c.name}</b><small>{count} {count===1?'товар':count>1&&count<5?'товари':'товарів'}</small><ChevronRight size={16}/></button>})}
  </div>
</section>



{featureSettings.new&&products.some(p=>p.is_new&&(p.status==='published'||isAdmin))&&<section className="new-arrivals-section">
  <div className="section-head">
    <div>
      <span className="eyebrow">ЩОЙНО ДОДАНО</span>
      <h2>Новинки AMAZONSAN</h2>
      <p>Найсвіжіші товари нашого каталогу</p>
    </div>
    <button
      className="btn secondary small"
      onClick={() => {
        setCategory('Усі категорії')
        setSubcategory('Усі підкатегорії')
        setOnlyFav(false)
        setOnlyNew(true)
        setCategoryFocus(false)
        setQuery('')
        setBudgetCap('')
        setStockFilter('all')
        setSort('new')
        document.querySelector('.catalog-section')?.scrollIntoView({ behavior: 'smooth' })
      }}
    >
      Усі новинки <ChevronRight size={16}/>
    </button>
  </div>

  <div className="product-grid">
    {[...products]
      .filter(p => p.is_new && (p.status === 'published' || isAdmin))
      .sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0,8)
      .map(p => (
        <article className="product-card future-product" key={`new-${p.id}`}>
          <div className="product-image" onClick={() => openProduct(p)} role="button" tabIndex={0}>
            {(p.image_urls?.[0] || p.image_url)
              ? <img src={p.image_urls?.[0] || p.image_url} alt={p.title} loading="lazy"/>
              : <div className="image-placeholder"><Package/></div>}
            <span className="tag new">НОВИНКА</span>
            {p.stock_status === 'out_of_stock' && <span className="tag soldout">НЕМАЄ В НАЯВНОСТІ</span>}
            <button
              className={`fav-btn ${favorites.includes(p.id) ? 'liked' : ''}`}
              onClick={e => { e.stopPropagation(); toggleFavorite(p.id) }}
              title="В обране"
            >
              <Heart size={16} fill={favorites.includes(p.id) ? 'currentColor' : 'none'}/>
            </button>
          </div>
          <div className="product-info">
            <span className="product-category"><CategoryIcon name={p.category} size={13}/>{p.category}</span>
            <h3><a href={`/product/${p.id}`} style={{color:'inherit',textDecoration:'none'}} onClick={e=>{e.preventDefault();openProduct(p)}}>{p.title}</a></h3>
            <p>{p.description || 'Детальна інформація про товар незабаром.'}</p>
            <div className="product-bottom">
              <div>
                {p.original_price_uah > p.price_uah && <del className="old-price">{money(p.original_price_uah)}</del>}
                <b>{money(p.price_uah)}</b>
                {p.price_usd != null && <small>${p.price_usd} на Amazon</small>}
              </div>
              <button className="arrow-btn" onClick={() => openProduct(p)} aria-label="Детальніше">
                <ChevronRight size={18}/>
              </button>
            </div>
            <button
              className={`compare-toggle ${compare.includes(p.id) ? 'selected' : ''}`}
              onClick={() => toggleCompare(p.id)}
            >
              {compare.includes(p.id) ? '✓ Додано до порівняння' : '+ Порівняти'}
            </button>
          </div>
        </article>
      ))}
  </div>
</section>}

{brandGroups.length>0&&<section className="home-section brand-section">
  <div className="section-head"><div><span className="eyebrow">ВІДОМИЙ ВИБІР</span><h2>Популярні бренди</h2><p>Переглядай товари конкретного бренду</p></div></div>
  <div className="brand-strip">{brandGroups.map(([brand,items])=><button key={brand} className="brand-tile" onClick={()=>runSearch(brand)}><b>{brand}</b><small>{items.length} {items.length===1?'товар':items.length>1&&items.length<5?'товари':'товарів'}</small></button>)}</div>
</section>}
 </>}
     {!query.trim() && <>
      
      {/* Повторну смугу новинок прибрано: повна добірка розміщена вище. */}
      {/* Блок «ДОБІРКА AMAZONSAN / Рекомендуємо» видалено на прохання власника. */}

      {featureSettings.bestsellers&&products.some(p=>p.is_best_seller&&p.status==='published')&&<section className="promo-section"><div className="section-head"><div><span className="eyebrow">ОБИРАЮТЬ ЧАСТІШЕ</span><h2>Хіти продажів</h2><p>Товари, які власник каталогу позначив як найпопулярніші</p></div></div><div className="promo-strip">{products.filter(p=>p.status==='published'&&p.is_best_seller).slice(0,4).map(p=><a key={p.id} href={`/product/${p.id}`}>{(p.image_urls?.[0]||p.image_url)&&<img src={p.image_urls?.[0]||p.image_url} alt="" loading="lazy" decoding="async"/>}<span>{p.title}</span><b>{money(p.price_uah)}</b></a>)}</div></section>}
      {featureSettings.editorPick&&products.some(p=>p.status==='published'&&p.is_editor_pick)&&<section className="promo-section"><div className="section-head"><div><span className="eyebrow">ОСОБЛИВА ДОБІРКА</span><h2>Вибір AMAZONSAN</h2></div></div><div className="promo-strip">{products.filter(p=>p.status==='published'&&p.is_editor_pick).slice(0,4).map(p=><a key={p.id} href={`/product/${p.id}`}>{(p.image_urls?.[0]||p.image_url)&&<img src={p.image_urls?.[0]||p.image_url} alt="" loading="lazy" decoding="async"/>}<span>{p.title}</span><b>{money(p.price_uah)}</b></a>)}</div></section>}
      {featureSettings.dealOfDay&&products.some(p=>p.status==='published'&&p.is_deal_of_day)&&<section className="promo-section"><div className="section-head"><div><span className="eyebrow">ОБРАНА ПРОПОЗИЦІЯ</span><h2>Товар дня</h2></div></div><div className="promo-strip">{products.filter(p=>p.status==='published'&&p.is_deal_of_day).slice(0,1).map(p=><a key={p.id} href={`/product/${p.id}`}>{(p.image_urls?.[0]||p.image_url)&&<img src={p.image_urls?.[0]||p.image_url} alt="" loading="lazy" decoding="async"/>}<span>{p.title}</span><b>{money(p.price_uah)}</b></a>)}</div></section>}
      {featureSettings.deals&&products.some(p=>p.status==='published'&&p.original_price_uah>p.price_uah)&&<section className="promo-section deal-section"><div className="section-head"><div><span className="eyebrow">ВИГІДНІ ПРОПОЗИЦІЇ</span><h2>Акції та знижки</h2><p>Порівнюй стару та актуальну ціну</p></div></div><div className="promo-strip">{products.filter(p=>p.status==='published'&&p.original_price_uah>p.price_uah).slice(0,4).map(p=><a key={p.id} href={`/product/${p.id}`}>{(p.image_urls?.[0]||p.image_url)&&<img src={p.image_urls?.[0]||p.image_url} alt="" loading="lazy" decoding="async"/>}<span>{p.title}</span><del>{money(p.original_price_uah)}</del><b>{money(p.price_uah)} · −{Math.round((1-p.price_uah/p.original_price_uah)*100)}%</b></a>)}</div></section>}
      {featureSettings.smart&&<section className="smart-callout"><div><span className="eyebrow">НЕ ЗНАЄШ, ЩО ОБРАТИ?</span><h2>Знайдемо те, що підходить саме тобі</h2><p>Вкажи бюджет і призначення — підберемо відповідні позиції з каталогу.</p></div><button className="btn primary" onClick={()=>setSmartFinder(true)}>Підібрати товар <ChevronRight size={17}/></button></section>}
      {featureSettings.recent&&recentlyViewed.length>0&&<section className="promo-section recent-viewed-section"><div className="section-head"><div><span className="eyebrow">ПОВЕРНИСЯ ДО ЦІКАВОГО</span><h2>Нещодавно переглянуті</h2></div></div><div className="promo-strip">{recentlyViewed.map(id=>publishedProducts.find(p=>p.id===id)).filter(Boolean).map(p=><a key={p.id} href={`/product/${p.id}`}>{(p.image_urls?.[0]||p.image_url)&&<img src={p.image_urls?.[0]||p.image_url} alt="" loading="lazy" decoding="async"/>}<span>{p.title}</span><b>{money(p.price_uah)}</b></a>)}</div></section>}
      </>}
      <section className="catalog-section future-catalog">
        <div className="section-head">
          <div><span className="eyebrow">ВІДКРИВАЙ · ОБИРАЙ · ПОРІВНЮЙ</span><h2>{onlyFav?'Обране':category==='Усі категорії'?'Каталог товарів':category}</h2><p>Знайди потрібне серед товарів AMAZONSAN</p></div>
          <div className="filters"><select value={stockFilter} onChange={e=>setStockFilter(e.target.value)} aria-label="Наявність"><option value="all">Будь-яка наявність</option><option value="in_stock">В наявності</option><option value="out_of_stock">Немає в наявності</option></select><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Сортування"><option value="new">Спочатку нові</option><option value="priceUp">Спочатку дешевші</option><option value="priceDown">Спочатку дорожчі</option><option value="name">За назвою</option><option value="best">Хіти продажів</option></select></div>
        </div>
        {(query || category!=='Усі категорії' || onlyFav || onlyNew || budgetCap || stockFilter!=='all') && <div className="active-filter">{query?`Пошук: ${query}`:onlyNew?'Новинки':onlyFav?'Показано обране':category}<button onClick={()=>{setQuery('');setCategory('Усі категорії');setSubcategory('Усі підкатегорії');setOnlyFav(false);setOnlyNew(false);setCategoryFocus(false);setBudgetCap('');setStockFilter('all')}}>✕ Очистити</button></div>}
        <div className="future-results">ЗНАЙДЕНО <b>{visible.length}</b> ТОВАРІВ <span>·</span> {subcategory!=='Усі підкатегорії'?subcategory:'УСІ ПІДКАТЕГОРІЇ'}</div>
        {visible.length ? <div className="product-grid">{visible.map(p=><article className="product-card future-product" key={p.id}>
          <div className="product-image" onClick={()=>openProduct(p)} role="button" tabIndex={0} onKeyDown={e=>e.key==='Enter'&&openProduct(p)}>
            {(p.image_urls?.[0]||p.image_url)?<img src={p.image_urls?.[0]||p.image_url} alt={p.title} loading="lazy"/>:<div className="image-placeholder"><Package/></div>}
            {p.is_new&&<span className="tag new">НОВИНКА</span>}{p.is_popular&&<span className="tag popular">ПОПУЛЯРНЕ</span>}{p.is_best_seller&&<span className="tag best">ХІТ ПРОДАЖІВ</span>}{p.is_editor_pick&&<span className="tag editorial">ВИБІР AMAZONSAN</span>}{p.is_exclusive&&<span className="tag exclusive">ЕКСКЛЮЗИВ</span>}{p.is_deal_of_day&&<span className="tag daydeal">ТОВАР ДНЯ</span>}{p.original_price_uah>p.price_uah&&<span className="tag sale">−{Math.round((1-p.price_uah/p.original_price_uah)*100)}%</span>}{p.stock_status==='out_of_stock'&&<span className="tag soldout">НЕМАЄ В НАЯВНОСТІ</span>}
            <button className={`fav-btn ${favorites.includes(p.id)?'liked':''}`} onClick={e=>{e.stopPropagation();toggleFavorite(p.id)}} title="В обране"><Heart size={16} fill={favorites.includes(p.id)?'currentColor':'none'}/></button>
          </div>
          <div className="product-info"><span className="product-category"><CategoryIcon name={p.category} size={13}/>{p.category}{p.subcategory?` · ${p.subcategory}`:''}</span><h3><a href={`/product/${p.id}`} style={{color:'inherit',textDecoration:'none'}} onClick={e=>{e.preventDefault();openProduct(p)}}>{p.title}</a></h3><p>{p.description||'Детальна інформація про товар незабаром.'}</p>
            <div className="product-bottom"><div>{p.original_price_uah>p.price_uah&&<del className="old-price">{money(p.original_price_uah)}</del>}<b>{money(p.price_uah)}</b>{p.price_usd!=null&&<small>${p.price_usd} на Amazon</small>}</div><button className="arrow-btn" onClick={()=>openProduct(p)} aria-label="Детальніше"><ChevronRight size={18}/></button></div>
            <button className={`compare-toggle ${compare.includes(p.id)?'selected':''}`} onClick={()=>toggleCompare(p.id)}>{compare.includes(p.id)?'✓ Додано до порівняння':'+ Порівняти'}</button>
            {isAdmin&&<div className="admin-inline"><button onClick={()=>deleteProduct(p.id)}><Trash2 size={13}/> Видалити</button><button onClick={()=>startEdit(p)}><Pencil size={13}/> Редагувати</button></div>}
          </div>
        </article>)}</div> : <div className="empty"><div className="empty-icon"><Package/></div><h3>Поки що нічого не знайдено</h3><p>Спробуй змінити пошуковий запит або вибрати іншу категорію.</p><button className="btn primary" onClick={()=>{setQuery('');setCategory('Усі категорії');setSubcategory('Усі підкатегорії');setOnlyFav(false);setOnlyNew(false);setCategoryFocus(false);setBudgetCap('');setStockFilter('all')}}>Показати всі товари</button></div>}
      </section>
      
    </>}
    {view==='inquiries'&&isAdmin&&<section className="account-page"><span className="eyebrow">ПРИВАТНО ДЛЯ ВЛАСНИКА</span><h1>Звернення відвідувачів</h1><p>Це приватні запити щодо товарів. На сайті немає кошика, оформлення замовлення чи приймання платежів.</p><button className="btn secondary" onClick={()=>setView('catalog')}>Повернутися до каталогу</button><div className="inquiry-list">{inquiries.length?inquiries.map(item=><article className="inquiry-card" key={item.id}><div><b>{item.product_title}</b><small>{item.customer_name} · {item.customer_contact}</small><small>{new Date(item.created_at).toLocaleString('uk-UA')} · {item.price_uah==null?'Ціну не вказано':money(item.price_uah)}</small>{item.message&&<p>{item.message}</p>}</div><select value={item.status} onChange={e=>updateInquiryStatus(item.id,e.target.value)}><option value="new">Нове</option><option value="contacted">Зв’язалися</option><option value="discussing">Узгодження</option><option value="completed">Завершено</option><option value="declined">Відхилено</option></select><button className="inquiry-delete-btn" onClick={()=>deleteInquiry(item.id)} title="Видалити звернення" aria-label="Видалити звернення"><Trash2 size={16}/></button></article>):<p>Поки що звернень немає.</p>}</div></section>}
    {view==='price-alerts'&&<section className="account-page"><span className="eyebrow">МОЇ СПОВІЩЕННЯ</span><h1>Зниження цін</h1><p>Тут з’являтимуться повідомлення, коли ціна товару, за яким ти стежиш, стане нижчою.</p><button className="btn secondary" onClick={()=>setView('catalog')}>Повернутися до каталогу</button><div className="price-notification-list">{priceNotifications.length?priceNotifications.map(item=><article className={`price-notification-item ${item.is_read?'':'unread'}`} key={item.id}><div><b>{item.product_title}</b><small>{new Date(item.created_at).toLocaleString('uk-UA')}</small><p>Ціна знизилася з <del>{money(item.previous_price_uah)}</del> до <strong>{money(item.current_price_uah)}</strong>.</p></div>{item.product_id&&<button className="btn secondary small" onClick={()=>{const p=products.find(product=>product.id===item.product_id);if(p){setView('catalog');openProduct(p)}else notify('Цей товар більше недоступний.')}}>Переглянути товар</button>}</article>):<p>Поки що сповіщень немає. Відкрий товар і натисни «Стежити за ціною».</p>}</div></section>}
    {view==='reviews-admin'&&isAdmin&&<section className="account-page"><span className="eyebrow">МОДЕРАЦІЯ</span><h1>Відгуки покупців</h1><p>Перевіряй відгуки перед публікацією. Опубліковані відгуки з’являються на сторінках відповідних товарів.</p><button className="btn secondary" onClick={()=>setView('catalog')}>Повернутися до каталогу</button><h2>Очікують на перевірку ({adminReviews.filter(item=>!item.is_approved).length})</h2><div className="inquiry-list">{adminReviews.filter(item=>!item.is_approved).length?adminReviews.filter(item=>!item.is_approved).map(item=><article className="inquiry-card review-admin-card" key={item.id}><div><b>{item.products?.title||'Товар'}</b><small>{item.display_name||'Користувач'} · {new Date(item.created_at).toLocaleString('uk-UA')}</small><span className="review-stars-static">{'★'.repeat(item.rating)}{'☆'.repeat(5-item.rating)}</span>{item.review_text&&<p>{item.review_text}</p>}</div><div className="review-admin-actions"><button className="btn primary small" onClick={()=>moderateReview(item.id,true)}>Опублікувати</button><button className="btn secondary small" onClick={()=>moderateReview(item.id,false)}>Відхилити</button></div></article>):<p>Немає відгуків, що очікують на перевірку.</p>}</div><h2 className="review-admin-published-title">Опубліковані відгуки ({adminReviews.filter(item=>item.is_approved).length})</h2><div className="inquiry-list">{adminReviews.filter(item=>item.is_approved).length?adminReviews.filter(item=>item.is_approved).map(item=><article className="inquiry-card review-admin-card" key={item.id}><div><b>{item.products?.title||'Товар'}</b><small>{item.display_name||'Користувач'} · {new Date(item.created_at).toLocaleString('uk-UA')}</small><span className="review-stars-static">{'★'.repeat(item.rating)}{'☆'.repeat(5-item.rating)}</span>{item.review_text&&<p>{item.review_text}</p>}</div><div className="review-admin-actions"><button className="btn secondary small" onClick={()=>deletePublishedReview(item.id)}><Trash2 size={14}/> Видалити</button></div></article>):<p>Поки що немає опублікованих відгуків.</p>}</div></section>}
    {view==='account'&&<section className="account-page"><span className="eyebrow">ОСОБИСТИЙ ПРОСТІР</span><h1>Мій кабінет</h1>{isAdmin&&<div className="admin-bar"><div><ShieldCheck size={17}/> Панель адміністратора</div><div className="admin-tools"><button className="btn secondary small ai-studio-launch" onClick={()=>setView("ai-studio")}><Sparkles size={16}/> AI Studio</button><button className="btn secondary small" onClick={openInquiries}><Mail size={16}/> Звернення</button><button className="btn secondary small" onClick={loadAdminReviews}><Star size={16}/> Відгуки</button><button className="btn primary small" onClick={()=>{setEditing(null);setForm(emptyForm);setStockHistory([]);setAiModel('');setAiPurpose('');setAiError('');setAdminOpen(true)}}><Plus size={16}/> Додати товар</button><button className="btn secondary small" onClick={exportJSON}><Download size={16}/> Експорт JSON</button><label className="btn secondary small file-btn"><Upload size={16}/> Імпорт JSON<input type="file" accept=".json,application/json" onChange={e=>e.target.files?.[0]&&importJSON(e.target.files[0])}/></label></div></div>}<div className="account-card"><div className="avatar">{session?.user?.email?.[0]?.toUpperCase()||'A'}</div><div><h3>{session?.user?.email}</h3><p>{isAdmin?'Адміністратор':'Користувач amazonsan'}</p></div></div><div className="account-actions"><button className="btn secondary" onClick={()=>{setOnlyFav(true);setOnlyNew(false);setCategoryFocus(false);setView('catalog')}}><Heart/> Моє обране ({favorites.length})</button><button className="btn secondary" onClick={openPriceNotifications}><Bell/> Сповіщення про ціни ({unreadPriceNotifications})</button>{isAdmin&&<button className="btn secondary" onClick={()=>setSettingsOpen(true)}><Settings/> Налаштування сайту</button>}<button className="btn secondary" onClick={signOut}><LogOut/> Вийти</button></div>{!configured&&<p className="setup-warning">Демонстраційний режим: підключи Supabase, щоб зберігати профіль та обране між пристроями.</p>}</section>}
    <footer><div className="footer-brand"><img className="footer-logo-image" src="/favicon.svg" alt=""/> <span>amazonsan</span></div><p>AMAZONSAN — український каталог товарів з Amazon: електроніка, техніка, товари для дому та аксесуари. Переглядайте характеристики й звертайтеся щодо товарів.</p><div className="footer-links"><button onClick={()=>notify('Зв’язок: додай свою контактну пошту в налаштуваннях проєкту.')}>Контакти</button><button onClick={()=>notify('Політика конфіденційності: додай власний документ перед публічним запуском.')}>Конфіденційність</button><button onClick={()=>notify('amazonsan — незалежний каталог, не пов’язаний з Amazon.')}>Про проєкт</button></div><small>amazonsan не є офіційним сайтом Amazon і не афілійований з Amazon.</small></footer>
   </main>
  </div>
  {categoryMenuOpen&&
  <div className="overlay category-menu-overlay" onClick={()=>setCategoryMenuOpen(false)}>
    <div className="category-menu" onClick={e=>e.stopPropagation()}>
      <div className="category-menu-head">
        <div>
          <span className="eyebrow">AMAZONSAN · DISCOVER</span>
          <h2>Обери свій напрям</h2>
          <p>Знайди потрібні товари серед наших категорій</p>
        </div>
        <button className="icon-btn" onClick={()=>setCategoryMenuOpen(false)} aria-label="Закрити">
          <X/>
        </button>
      </div>

      <div className="category-menu-grid">
        <button className="category-menu-item category-all" onClick={()=>openHeroCategory('Усі категорії')}>
          <span className="category-menu-icon"><LayoutGrid/></span>
          <span><b>Усі категорії</b><small>Переглянути весь каталог</small></span>
          <ChevronRight/>
        </button>

        {categories.map((c,i)=>(
          <button
            key={c.name}
            className="category-menu-item"
            style={{'--menu-delay':`${i*25}ms`}}
            onClick={()=>openHeroCategory(c.name)}
          >
            <span className="category-menu-icon"><CategoryIcon name={c.name} size={22}/></span>
            <span><b>{c.name}</b><small>{c.subs.length} підкатегорій</small></span>
            <ChevronRight/>
          </button>
        ))}
      </div>

      <div className="category-menu-footer">
        <Sparkles size={16}/>
        <span>Обирай, переглядай та зберігай цікаві товари</span>
      </div>
    </div>
  </div>
}
  {selected&&<div className="overlay" onClick={closeProduct}><div className="modal detail-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><span className="eyebrow">ДЕТАЛІ ТОВАРУ</span><button className="icon-btn" onClick={closeProduct}><X/></button></div><div className="detail-grid"><div className="detail-gallery">
  <div className="detail-image" style={{position:'relative'}}>
    {(selected.image_urls?.[selectedImageIndex]||selected.image_url)
      ?<img src={selected.image_urls?.[selectedImageIndex]||selected.image_url} alt={selected.title}/>
      :<Package/>}
    {selected.stock_status==='out_of_stock'&&<span className="tag soldout detail-soldout-overlay">НЕМАЄ В НАЯВНОСТІ</span>}
  </div>
  {(selected.image_urls?.length||selected.image_url)&&
    <div className="detail-thumbnails">
      {(selected.image_urls?.length?selected.image_urls:[selected.image_url]).map((url,index)=>(
        <button key={index} className={`detail-thumb ${selectedImageIndex===index?'active':''}`} onClick={()=>setSelectedImageIndex(index)}>
          <img src={url} alt={`${selected.title} — фото ${index+1}`}/>
        </button>
      ))}
    </div>
  }
</div><div><span className="product-category"><CategoryIcon name={selected.category} size={13}/>{selected.category} · {selected.subcategory}</span><h2>{selected.title}</h2><p>{selected.description}</p><div className="detail-price">{selected.original_price_uah>selected.price_uah&&<del className="old-price">{money(selected.original_price_uah)}</del>}{money(selected.price_uah)}{selected.price_usd&&<small>${selected.price_usd} на Amazon</small>}</div><p className="inquiry-note">ID товару: <code>{selected.id}</code></p>{Array.isArray(selected.specs)&&selected.specs.length>0&&<ul className="spec-list">{selected.specs.map((s,index)=><li key={`${selected.id}-spec-${index}`}>{s}</li>)}</ul>}<section className="product-faq" aria-labelledby="product-faq-title"><h3 id="product-faq-title">Поширені запитання</h3><details><summary>Чи є товар у наявності?</summary><p>{selected.stock_status==="out_of_stock"?"Наразі товар позначений як такий, що немає в наявності. Можна уточнити у власника можливість замовлення.":"За даними каталогу товар є в наявності. Актуальну наявність можна уточнити у власника."}</p></details>{Array.isArray(selected.specs)&&selected.specs.length>0&&<details><summary>Які характеристики товару?</summary><ul>{selected.specs.map((spec,index)=><li key={`${selected.id}-faq-spec-${index}`}>{spec}</li>)}</ul></details>}<details><summary>Чи можна домовитися про ціну?</summary><p>Так. Ціна на сайті не є остаточною — її можна обговорити з власником та уточнити можливу індивідуальну знижку.</p></details></section><div className="inquiry-guidance" style={{margin:"18px 0",padding:"16px 18px",border:"1px solid rgba(140,234,255,.22)",borderRadius:14,background:"#080d1c",color:"#f3f6ff",lineHeight:1.6}}><b style={{color:"#f3f6ff"}}>Сподобався товар?</b><p style={{color:"#f3f6ff",marginBottom:0}}>На всі товари можливий торг. Ціна, зазначена на сайті, не є остаточною — після звернення можна обговорити індивідуальну знижку, і вона може бути нижчою. Натисніть кнопку «Зв’язатися з власником» та залиште повідомлення, щоб уточнити найкращу доступну ціну, наявність і умови отримання.</p></div><div className="detail-actions"><button className={`btn ${priceTracking?'primary':'secondary'}`} onClick={togglePriceTracking} disabled={selected.price_uah==null||Number(selected.price_uah)<=0}><Bell size={16}/>{priceTracking?'Стежимо за ціною':'Стежити за ціною'}</button><button className="btn secondary" onClick={copyProductLink}><Download size={16}/> Копіювати посилання</button><button className="btn secondary" onClick={()=>toggleCompare(selected.id)}>Порівняти</button><button className="btn secondary" onClick={()=>toggleFavorite(selected.id)}><Heart size={17}/> Зберегти</button><button className="btn primary" onClick={()=>setInquiryOpen(true)}><Mail size={16}/> Зв’язатися з власником</button>{selected.amazon_url&&<a className="btn secondary" href={selected.amazon_url} target="_blank" rel="noreferrer">Джерело товару <ExternalLink size={16}/></a>}</div><p className="inquiry-note">Це інформаційний каталог. Надсилання звернення не є оформленням замовлення або оплатою.</p></div></div>
  <section className="product-reviews">
    <div className="section-head"><div><span className="eyebrow">ВРАЖЕННЯ ПОКУПЦІВ</span><h2>Відгуки та оцінки</h2></div><div className="reviews-rating">{productReviews.length?<>★ {((productReviews.reduce((sum,r)=>sum+Number(r.rating||0),0))/productReviews.length).toFixed(1)} <small>({productReviews.length})</small></>:'Ще немає оцінок'}</div></div>
    <div className="review-compose">
      <div className="review-stars" aria-label="Оцінка від одного до п’яти">
        {[1,2,3,4,5].map(star=><button type="button" key={star} className={star<=reviewForm.rating?'selected':''} onClick={()=>setReviewForm(form=>({...form,rating:star}))} aria-label={`Оцінка ${star} з 5`}>★</button>)}
      </div>
      <textarea rows="3" maxLength={2000} value={reviewForm.text} onChange={e=>setReviewForm(form=>({...form,text:e.target.value}))} placeholder="Поділися враженнями про товар (необов’язково)"/>
      <button className="btn primary small" disabled={reviewBusy} onClick={submitReview}>{reviewBusy?'Надсилання…':'Надіслати відгук'}</button>
      <small>Відгуки публікуються після перевірки адміністратором. Один відгук на товар від одного акаунта.</small>
    </div>
    <div className="review-list">{productReviews.length?productReviews.map(review=><article className="review-item" key={review.id}><div><b>{review.display_name||'Користувач'}</b><span className="review-stars-static">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</span></div><small>{new Date(review.created_at).toLocaleDateString('uk-UA')}</small>{review.review_text&&<p>{review.review_text}</p>}</article>):<p className="muted">Поки що немає опублікованих відгуків. Будь першим!</p>}</div>
  </section>
 </div></div>}
  {smartFinder&&<div className="overlay" onClick={()=>setSmartFinder(false)}><div className="modal auth-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">SMART FINDER</span><h2>Розумний підбір товару</h2></div><button className="icon-btn" onClick={()=>setSmartFinder(false)}><X/></button></div><label>Для чого шукаєш товар?<select value={finderNeed} onChange={e=>setFinderNeed(e.target.value)}><option value="">Будь-яке призначення</option>{categories.map(c=><option value={c.name}>{c.name}</option>)}</select></label><label>Бюджет до (грн)<input type="number" min="0" value={finderBudget} onChange={e=>setFinderBudget(e.target.value)} placeholder="Наприклад, 3000"/></label><label>Що найважливіше?<input value={finderFeature} onChange={e=>setFinderFeature(e.target.value)} placeholder="Наприклад, автономність, компактність"/></label><p className="muted">Підбір використовує наявні категорії, ціни та описи каталогу. Це базовий фільтр, не зовнішній AI-сервіс.</p><button className="btn primary full-btn" onClick={()=>{setCategory(finderNeed||'Усі категорії');setSubcategory('Усі підкатегорії');setQuery(finderFeature);setBudgetCap(finderBudget);setSort('priceUp');setOnlyFav(false);setOnlyNew(false);setCategoryFocus(false);setSmartFinder(false);setView('catalog');setTimeout(()=>document.querySelector('.catalog-section')?.scrollIntoView({behavior:'smooth'}),100)}}>Показати відповідні товари</button></div></div>}
  {inquiryOpen&&selected&&<div className="overlay" onClick={()=>setInquiryOpen(false)}><div className="modal auth-modal inquiry-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">ПОВІДОМЛЕННЯ ОЛЕКСАНДРУ</span><h2>Зацікавив товар?</h2></div><button className="icon-btn" onClick={()=>setInquiryOpen(false)}><X/></button></div><p><b>{selected.title}</b><br/><span className="muted">{money(selected.price_uah)} · ціна для ознайомлення на момент звернення</span></p><div className="website-field" aria-hidden="true"><label>Не заповнюйте це поле<input tabIndex="-1" autoComplete="off" value={inquiryTrap} onChange={e=>setInquiryTrap(e.target.value)}/></label></div><label>Ваше ім’я <span aria-hidden="true">*</span><input required value={inquiryForm.name} onChange={e=>setInquiryForm(f=>({...f,name:e.target.value}))} maxLength={100} placeholder="Як до вас звертатися"/></label><label>Номер телефону <span aria-hidden="true">*</span><input type="tel" required value={inquiryForm.contact} onChange={e=>setInquiryForm(f=>({...f,contact:e.target.value}))} maxLength={40} autoComplete="tel" placeholder="Введіть номер у будь-якому форматі"/></label><label>Повідомлення (необов’язково)<textarea rows="3" value={inquiryForm.message} onChange={e=>setInquiryForm(f=>({...f,message:e.target.value}))} maxLength={1000} placeholder="Ваше запитання щодо товару"/></label><p className="inquiry-note">Надсилаючи звернення, ви погоджуєтеся, що власник каталогу використає ці контактні дані лише для відповіді на ваш запит. Звернення не є замовленням і не передбачає оплату на сайті.</p><button className="btn primary full-btn" disabled={inquiryBusy} onClick={sendInquiry}>{inquiryBusy?'Надсилання…':'Надіслати звернення'}</button></div></div>}
  {authOpen&&<div className="overlay" onClick={()=>setAuthOpen(false)}><div className="modal auth-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">AMAZONSAN · ОСОБИСТИЙ КАБІНЕТ</span><h2>{authMode==='login'?'Вхід до акаунта':authMode==='signup'?'Створення акаунта':'Встановлення нового пароля'}</h2><p className="muted">{authMode==='update-password'?'Введіть новий пароль для свого акаунта.':'Увійдіть або зареєструйтеся, щоб користуватися особистим кабінетом. Можна також продовжити через Google.'}</p></div><button className="icon-btn" onClick={()=>setAuthOpen(false)}><X/></button></div><label>{authMode==='recovery'?'Email адміністратора':'Email'}<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder={authMode==='recovery'?'Введіть email адміністратора':'Ваш email'} autoComplete="email"/></label>{authMode!=='recovery'&&<label>{authMode==='update-password'?'Новий пароль':'Пароль'}<div className="password-field"><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={authMode==='signup'||authMode==='update-password'?'Пароль (від 6 символів)':'Ваш пароль'} autoComplete={authMode==='signup'||authMode==='update-password'?'new-password':'current-password'}/><button type="button" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff/>:<Eye/>}</button></div></label>}{authError&&<p className={authMode==='signup'&&authError.startsWith('Майже готово')?'setup-warning':'error'}>{authError}</p>}{authMode==='recovery'?<><button className="btn primary full-btn" onClick={recoverAdminPassword} disabled={recoveryBusy}>{recoveryBusy?'Надсилання листа…':'Надіслати посилання на email'}</button><button className="btn secondary full-btn" onClick={()=>{setAuthMode('login');setAuthError('')}}>Повернутися до входу</button></>:authMode==='login'?<><button className="btn primary full-btn" onClick={signIn}>Увійти за email</button><button className="btn google-btn full-btn" onClick={googleLogin}><span aria-hidden="true">G</span> Увійти через Google</button><button className="btn secondary full-btn" onClick={()=>{setAuthMode('recovery');setAuthError('');setPassword('')}}>Забули пароль?</button></>:authMode==='signup'?<><button className="btn primary full-btn" onClick={signUp}>Зареєструватися</button><button className="btn google-btn full-btn" onClick={googleLogin}><span aria-hidden="true">G</span> Зареєструватися через Google</button></>:<button className="btn primary full-btn" onClick={updatePassword}>Зберегти новий пароль</button>}<p className="switch-auth">{authMode==='recovery'?'Повернутися до входу':authMode==='login'?'Ще не маєте акаунта?':'Вже маєте акаунт?'} <button onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthError('');setPassword('')}}>{authMode==='recovery'?'Увійти':authMode==='login'?'Зареєструватися':'Увійти'}</button></p></div></div>}
  {adminOpen&&<div className="overlay" onClick={()=>setAdminOpen(false)}>{adminForm}</div>}
  {settingsOpen&&<div className="overlay admin-settings-overlay" onClick={()=>setSettingsOpen(false)}><div className="modal admin-settings-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Налаштування сайту</h2><button className="icon-btn" onClick={()=>setSettingsOpen(false)}><X/></button></div><p><b>Керування блоками головної сторінки</b></p><div className="feature-switches">
  {[
    ['new','Новинки AMAZONSAN'],
    ['bestsellers','Хіти продажів'],
    ['deals','Акції та знижки'],
    ['recommendations','Рекомендуємо'],
    ['recent','Нещодавно переглянуті'],
    ['smart','Розумний підбір'],
    ['editorPick','Вибір AMAZONSAN'],
    ['dealOfDay','Товар дня']
  ].map(([k,label])=>(
    <label key={k}>
      <input
        type="checkbox"
        checked={!!featureSettings[k]}
        onChange={()=>toggleFeature(k)}
      />
      {label}
    </label>
  ))}
</div><p>Іконка сайту (favicon)</p><div className="icon-preview"><img src={siteIcon} alt="Поточна іконка"/> <span>Поточна іконка amazonsan</span></div><label className="upload-label"><ImagePlus size={17}/> Завантажити нову іконку<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" onChange={e=>{const f=e.target.files?.[0];if(f){const u=URL.createObjectURL(f);setSiteIcon(u);notify('Попередній перегляд іконки оновлено. Для постійної заміни заміни public/favicon.svg у файлах сайту.')}}}/></label><p className="muted">Поточна версія підтримує попередній перегляд. Для публікації нової іконки заміни favicon.svg та icon.svg у проєкті й опублікуй оновлення.</p></div></div>}
  {view==="ai-studio"&&isAdmin&&<Suspense fallback={<div style={{padding:"24px",color:"#cbd5e1"}}>Завантаження AI Studio…</div>}><AIStudio session={session} onClose={()=>setView("catalog")} onPrepare={draft=>{setStockHistory([]);const placement=inferCatalogPlacement([draft.categoryHint,draft.productType,draft.title,draft.brand,draft.model,draft.description].filter(Boolean).join(" "));setEditing(null);setForm({...emptyForm,...draft,category:placement.category,subcategory:placement.subcategory,price_uah:"",original_price_uah:"",price_usd:"",image_url:draft.image_urls?.[0]||"",image_urls:draft.image_urls||[],specs:(draft.specs||[]).join("\n"),amazon_url:draft.amazon_url||"",stock_status:"in_stock",status:"published"});setView("catalog");setAdminOpen(true);notify("Картку передано в каталог. Назву та автоматично визначені категорію й підкатегорію перевір перед збереженням.")}}/></Suspense>}
  {catalogError&&<div className="error" role="alert">Помилка підключення каталогу Supabase: {catalogError}</div>}
  {notice&&<div className="toast"><Check size={17}/>{notice}</div>}
  {!configured&&<div className="demo-ribbon"><Info size={14}/> ДЕМО-РЕЖИМ · ПІДКЛЮЧИ SUPABASE ДЛЯ ПОВНОЇ РОБОТИ</div>}
 </div>
}
export default App
