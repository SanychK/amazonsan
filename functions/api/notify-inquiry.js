const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))

export async function onRequestPost({request,env}){
  try{
    if(!env.RESEND_API_KEY||!env.RESEND_FROM_EMAIL||!env.ADMIN_NOTIFICATION_EMAIL){
      return json({error:"Поштові сповіщення ще не налаштовані в Cloudflare Pages."},503)
    }
    const supabaseUrl=env.SUPABASE_URL||env.VITE_SUPABASE_URL
    const serviceKey=env.SUPABASE_SERVICE_ROLE_KEY
    if(!supabaseUrl||!serviceKey)return json({error:"Не налаштований серверний доступ до Supabase."},503)

    const body=await request.json()
    const inquiryId=String(body.inquiryId||"")
    if(!/^[0-9a-f-]{36}$/i.test(inquiryId))return json({error:"Некоректний ідентифікатор звернення."},400)

    const headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey}
    const inquiryResponse=await fetch(
      supabaseUrl+"/rest/v1/product_inquiries?id=eq."+encodeURIComponent(inquiryId)+"&select=id,product_title,price_uah,customer_name,customer_contact,message,created_at,email_notification_sent_at",
      {headers}
    )
    if(!inquiryResponse.ok)return json({error:"Не вдалося перевірити звернення в базі."},502)
    const rows=await inquiryResponse.json()
    const inquiry=rows?.[0]
    if(!inquiry)return json({error:"Звернення не знайдено."},404)
    if(inquiry.email_notification_sent_at)return json({ok:true,alreadySent:true})

    const price=inquiry.price_uah==null?"Не вказана":new Intl.NumberFormat("uk-UA",{style:"currency",currency:"UAH",maximumFractionDigits:0}).format(Number(inquiry.price_uah))
    const created=new Date(inquiry.created_at).toLocaleString("uk-UA",{timeZone:"Europe/Kyiv"})
    const html=`<div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:640px">
      <h2 style="color:#17365b">Нове звернення з AMAZONSAN</h2>
      <p><b>Товар:</b> ${escapeHtml(inquiry.product_title)}</p>
      <p><b>Ціна на момент звернення:</b> ${escapeHtml(price)}</p>
      <p><b>Ім’я покупця:</b> ${escapeHtml(inquiry.customer_name)}</p>
      <p><b>Контакт для відповіді:</b> ${escapeHtml(inquiry.customer_contact)}</p>
      <p><b>Повідомлення:</b><br>${escapeHtml(inquiry.message||"Покупець не додав повідомлення.").replace(/\n/g,"<br>")}</p>
      <p style="color:#748094;font-size:12px">Отримано: ${escapeHtml(created)}</p>
      <p><a href="https://amazonsan.pages.dev/">Відкрити AMAZONSAN</a> та переглянути звернення в адмінпанелі.</p>
    </div>`
    const mailResponse=await fetch("https://api.resend.com/emails",{
      method:"POST",
      headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({
        from:env.RESEND_FROM_EMAIL,
        to:[env.ADMIN_NOTIFICATION_EMAIL],
        subject:"Нове звернення щодо товару: "+String(inquiry.product_title||"AMAZONSAN").slice(0,120),
        html,
        text:[
          "Нове звернення з AMAZONSAN",
          "Товар: "+inquiry.product_title,
          "Ціна: "+price,
          "Ім’я: "+inquiry.customer_name,
          "Контакт: "+inquiry.customer_contact,
          "Повідомлення: "+(inquiry.message||"Не додано"),
          "Дата: "+created
        ].join("\n")
      })
    })
    const mailData=await mailResponse.json().catch(()=>({}))
    if(!mailResponse.ok)return json({error:"Сервіс електронної пошти не прийняв лист.",details:mailData.message||mailData.name||"Помилка надсилання."},502)

    const sentAt=new Date().toISOString()
    const markResponse=await fetch(
      supabaseUrl+"/rest/v1/product_inquiries?id=eq."+encodeURIComponent(inquiryId),
      {method:"PATCH",headers:{...headers,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify({email_notification_sent_at:sentAt,email_notification_error:null})}
    )
    if(!markResponse.ok)return json({ok:true,warning:"Лист надіслано, але статус надсилання не вдалося зберегти."})
    return json({ok:true})
  }catch(error){
    return json({error:error?.message||"Не вдалося надіслати поштове сповіщення."},500)
  }
}
