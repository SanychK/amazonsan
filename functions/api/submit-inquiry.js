const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})
const clean=(value,max)=>String(value??"").trim().slice(0,max)
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))

export async function onRequestPost({request,env}){
  try{
    const siteUrl=String(env.SITE_URL||new URL(request.url).origin).replace(/\/+$/,"")
    const origin=request.headers.get("Origin")
    if(!origin||origin!==new URL(request.url).origin)return json({error:"Запит має надходити з AMAZONSAN."},403)
    const supabaseUrl=env.SUPABASE_URL||env.VITE_SUPABASE_URL
    const serviceKey=env.SUPABASE_SERVICE_ROLE_KEY
    const publicKey=env.SUPABASE_ANON_KEY||env.VITE_SUPABASE_ANON_KEY
    const databaseKey=serviceKey||publicKey
    if(!supabaseUrl||!databaseKey)return json({error:"Не налаштоване підключення до Supabase."},503)
    if(!request.headers.get("Content-Type")?.toLowerCase().includes("application/json"))return json({error:"Очікується JSON-запит."},415)
    const rawBody=await request.text()
    if(new TextEncoder().encode(rawBody).length>12000)return json({error:"Занадто великий запит."},413)
    let body
    try{body=JSON.parse(rawBody)}catch{return json({error:"Некоректний JSON-запит."},400)}
    if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Некоректний формат звернення."},400)
    // Honeypot: bots that fill the hidden field receive a fake success response.
    if(clean(body.company,160))return json({ok:true,emailSent:false})
    const productId=clean(body.productId,36)
    const productTitle=clean(body.productTitle,200)
    const customerName=clean(body.customerName,100)
    const customerContact=clean(body.customerContact,180)
    const message=clean(body.message,1000)
    const price=body.priceUah===null||body.priceUah===""?null:Number(body.priceUah)
    if(!/^[0-9a-f-]{36}$/i.test(productId)||!productTitle||!customerName||customerName.length<1||customerContact.length<3||!Number.isFinite(price)&&price!==null||price!==null&&price<0){
      return json({error:"Перевір назву товару, ім’я, контактні дані та ціну."},400)
    }

    const headers={apikey:databaseKey,Authorization:"Bearer "+databaseKey,"Content-Type":"application/json","Prefer":serviceKey?"return=representation":"return=minimal"}
    const insertResponse=await fetch(supabaseUrl+"/rest/v1/product_inquiries",{
      method:"POST",headers,
      body:JSON.stringify({product_id:productId,product_title:productTitle,price_uah:price,customer_name:customerName,customer_contact:customerContact,message:message||null,status:"new"})
    })
    if(!insertResponse.ok){
      const detail=await insertResponse.text().catch(()=>"")
      console.error("AMAZONSAN inquiry insert failed",detail.slice(0,500))
      return json({error:"Не вдалося зберегти звернення. Спробуй ще раз."},502)
    }
    let inquiry=null
    if(serviceKey){
      const inserted=await insertResponse.json().catch(()=>[])
      inquiry=inserted?.[0]||null
      if(!inquiry?.id)return json({error:"Звернення збережено, але не вдалося отримати його номер."},502)
    }

    if(!env.RESEND_API_KEY||!env.RESEND_FROM_EMAIL||!env.ADMIN_NOTIFICATION_EMAIL){
      return json({ok:true,emailSent:false})
    }

    const formattedPrice=price===null?"Не вказана":new Intl.NumberFormat("uk-UA",{style:"currency",currency:"UAH",maximumFractionDigits:0}).format(price)
    const created=new Date(inquiry?.created_at||Date.now()).toLocaleString("uk-UA",{timeZone:"Europe/Kyiv"})
    const html=`<div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:640px">
      <h2 style="color:#17365b">Нове звернення з AMAZONSAN</h2>
      <p><b>Товар:</b> ${escapeHtml(productTitle)}</p>
      <p><b>Ціна на момент звернення:</b> ${escapeHtml(formattedPrice)}</p>
      <p><b>Ім’я покупця:</b> ${escapeHtml(customerName)}</p>
      <p><b>Контакт для відповіді:</b> ${escapeHtml(customerContact)}</p>
      <p><b>Повідомлення:</b><br>${escapeHtml(message||"Покупець не додав повідомлення.").replace(/\n/g,"<br>")}</p>
      <p style="color:#748094;font-size:12px">Отримано: ${escapeHtml(created)}</p>
      <p><a href="${siteUrl}/">Відкрити AMAZONSAN</a> та переглянути звернення в адмінпанелі.</p>
    </div>`
    const mailResponse=await fetch("https://api.resend.com/emails",{
      method:"POST",
      headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({
        from:env.RESEND_FROM_EMAIL,to:[env.ADMIN_NOTIFICATION_EMAIL],
        subject:"Нове звернення щодо товару: "+productTitle.slice(0,120),
        html,
        text:["Нове звернення з AMAZONSAN","Товар: "+productTitle,"Ціна: "+formattedPrice,"Ім’я: "+customerName,"Контакт: "+customerContact,"Повідомлення: "+(message||"Не додано"),"Дата: "+created].join("\n")
      })
    })
    const mailData=await mailResponse.json().catch(()=>({}))
    if(!mailResponse.ok){
      const reason=clean(mailData.message||mailData.name||"Помилка надсилання листа.",500)
      if(inquiry?.id)await fetch(supabaseUrl+"/rest/v1/product_inquiries?id=eq."+encodeURIComponent(inquiry.id),{
        method:"PATCH",headers:{...headers,Prefer:"return=minimal"},
        body:JSON.stringify({email_notification_error:reason})
      }).catch(()=>{})
      console.error("AMAZONSAN inquiry email failed",reason)
      return json({ok:true,emailSent:false})
    }

    if(inquiry?.id){
      const sentAt=new Date().toISOString()
      await fetch(supabaseUrl+"/rest/v1/product_inquiries?id=eq."+encodeURIComponent(inquiry.id),{
        method:"PATCH",headers:{...headers,Prefer:"return=minimal"},
        body:JSON.stringify({email_notification_sent_at:sentAt,email_notification_error:null})
      }).catch(error=>console.error("AMAZONSAN email status update failed",error))
    }
    return json({ok:true,emailSent:true})
  }catch(error){
    console.error("AMAZONSAN inquiry endpoint error",error)
    return json({error:"Не вдалося обробити звернення. Спробуй ще раз."},500)
  }
}
