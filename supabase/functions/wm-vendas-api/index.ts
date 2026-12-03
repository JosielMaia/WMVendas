import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const allowedOrigins = new Set([
  "https://wm-vendas.vercel.app",
  "https://wm-vendas.aglow-box-0101.chatgpt.site",
]);
const corsBase = {
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const authClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const WM_TENANT_SLUG = "wm-vendas";
let wmTenantIdCache = "";
async function getWmTenantId() {
  if (wmTenantIdCache) return wmTenantIdCache;
  const { data, error } = await db.from("wm_tenants").select("id").eq("slug", WM_TENANT_SLUG).eq("active", true).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Tenant WM Vendas não encontrado.");
  wmTenantIdCache = data.id as string;
  return wmTenantIdCache;
}
async function getPublicTenantId(value:unknown){
  const slug=tenantSlug(String(value||WM_TENANT_SLUG))||WM_TENANT_SLUG;
  const {data,error}=await db.from("wm_tenants").select("id,subscription_status,trial_ends_at,grace_until").eq("slug",slug).eq("active",true).maybeSingle();
  if(error)throw error;if(!data)throw new Error("Loja não encontrada.");
  const now=Date.now(),trialOk=data.subscription_status==="trialing"&&(!data.trial_ends_at||new Date(data.trial_ends_at).getTime()>=now),graceOk=data.subscription_status==="past_due"&&data.grace_until&&new Date(data.grace_until).getTime()>=now;
  if(!["active"].includes(data.subscription_status)&&!trialOk&&!graceOk)throw new Error("Esta loja está temporariamente indisponível.");
  return data.id as string;
}
async function sha(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
async function requireSession(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const tokenHash = await sha(token);
  const { data } = await db.from("wm_sessions").select("id,last_seen_at,tenant_id,user_id,member_id,role").eq("token_hash", tokenHash).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (data && (!data.last_seen_at || Date.now()-new Date(data.last_seen_at).getTime()>300000)) await db.from("wm_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  return data ? { id: data.id, tokenHash, tenantId: data.tenant_id as string, userId:data.user_id as string|null, memberId:data.member_id as string|null, role:data.role as string|null } : null;
}
function tenantSlug(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)}
function tenantCanOperate(tenant:any){const now=Date.now();if(tenant?.subscription_status==="active")return true;if(tenant?.subscription_status==="trialing")return !tenant.trial_ends_at||new Date(tenant.trial_ends_at).getTime()>=now;if(tenant?.subscription_status==="past_due")return !!tenant.grace_until&&new Date(tenant.grace_until).getTime()>=now;return false}
const businessSegments:Record<string,Set<string>>={
  commerce:new Set(["beauty_jewelry","fashion","footwear","general_retail"]),
  food:new Set(["confectionery","sweets_savories","bakery","meals"]),
  services:new Set(["beauty_services","maintenance","professional_services"]),
};
function businessProfile(activityValue:unknown,segmentValue:unknown){
  const activity=String(activityValue||"commerce"),segment=String(segmentValue||"general_retail");
  if(!businessSegments[activity]?.has(segment))return null;
  return {activity,segment};
}

function loanLateCharges(loan:any, installment:any, normalPaidTotal:number, interestOnlyPaidTotal=0, asOfDate=new Date().toISOString().slice(0,10)) {
  const totalInterest=Number(loan.interest_amount||0);
  const count=Math.max(1,Number(loan.installments||1));
  const baseInterest=Number((totalInterest/count).toFixed(2));
  const n=Number(installment.installment_number||1);
  const contractualInterest=n<count ? baseInterest : Number((totalInterest-baseInterest*(count-1)).toFixed(2));
  const principalAmount=Math.max(0,Number((Number(installment.amount||0)-contractualInterest).toFixed(2)));
  const principalRemaining=Math.max(0,Number((principalAmount-normalPaidTotal).toFixed(2)));
  const interestRemaining=Math.max(0,Number((contractualInterest-interestOnlyPaidTotal).toFixed(2)));
  const baseRemaining=Number((principalRemaining+interestRemaining).toFixed(2));
  const due=new Date(String(installment.due_date||"")+"T00:00:00Z");
  const asOf=new Date(String(asOfDate)+"T00:00:00Z");
  const rawDays=Math.floor((asOf.getTime()-due.getTime())/86400000);
  const grace=Math.max(0,Number(loan.grace_days||0));
  const daysLate=Math.max(0,rawDays-grace);
  let penalty=0, interest=0;
  if(daysLate>0 && baseRemaining>0){
    penalty=Number((baseRemaining*Number(loan.late_penalty_rate||0)/100).toFixed(2));
    const daily=Number(loan.late_interest_daily_rate||0)/100;
    if(daily>0) interest=loan.late_interest_compound ? Number((baseRemaining*(Math.pow(1+daily,daysLate)-1)).toFixed(2)) : Number((baseRemaining*daily*daysLate).toFixed(2));
    const cap=Number(installment.amount||0)*Number(loan.late_charge_cap_rate||0)/100;
    if(Number.isFinite(cap) && penalty+interest>cap){
      if(penalty>=cap){ penalty=Math.max(0,Number(cap.toFixed(2))); interest=0; }
      else interest=Math.max(0,Number((cap-penalty).toFixed(2)));
    }
  }
  return {daysLate,latePenalty:penalty,lateInterest:interest,lateCharges:Number((penalty+interest).toFixed(2)),contractualInterest,interestPaid:interestOnlyPaidTotal,remainingInterest:interestRemaining,principalRemaining,principalPaid:Math.min(normalPaidTotal,principalAmount),totalDue:Number((baseRemaining+penalty+interest).toFixed(2))};
}

const sellerActions=new Set(["session_check","list","barcode_lookup","logout","create_customer","create_sale","create_express_sale","create_manual_sale","create_product","update_product","mark_paid","customer_history","update_store_order_status","create_loan","update_loan","cancel_loan","record_loan_payment","record_loan_interest_payment","personal_records_list","create_personal_record","record_personal_payment"]);
const viewerActions=new Set(["session_check","list","barcode_lookup","logout"]);
function canRun(role:string,action:string){return role==="owner"||role==="admin"||(role==="seller"&&sellerActions.has(action))||(role==="viewer"&&viewerActions.has(action))}
async function audit(session:{tenantId:string;userId:string|null;memberId:string|null;role:string|null},eventType:string,entityType:string,entityId:string|null,metadata:Record<string,unknown>={}){
  await db.from("wm_audit_events").insert({tenant_id:session.tenantId,actor_type:session.userId?"user":"legacy_pin",actor_id:session.userId||session.memberId||null,event_type:eventType,entity_type:entityType,entity_id:entityId,metadata:{role:session.role||"owner",...metadata}});
}

function pixField(id: string, value: string) {
  return id + String(value.length).padStart(2, "0") + value;
}
function pixText(value: string, max: number) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().slice(0, max);
}
function pixCrc(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function buildPixPayload(key: string, holder: string, city: string, amount: number, reference: string) {
  const merchant = pixField("00", "BR.GOV.BCB.PIX") + pixField("01", key.trim());
  let payload = pixField("00", "01") + pixField("26", merchant) + pixField("52", "0000") + pixField("53", "986");
  payload += pixField("54", amount.toFixed(2)) + pixField("58", "BR");
  payload += pixField("59", pixText(holder, 25) || "WM VENDAS");
  payload += pixField("60", pixText(city, 15) || "SAO PAULO");
  payload += pixField("62", pixField("05", pixText(reference, 25) || "***"));
  payload += "6304";
  return payload + pixCrc(payload);
}

Deno.serve(async (req) => {
  const requestOrigin = req.headers.get("origin") || "";
  const allowedOrigin = allowedOrigins.has(requestOrigin)
    ? requestOrigin
    : "https://wm-vendas.vercel.app";
  const cors = { ...corsBase, "Access-Control-Allow-Origin": allowedOrigin, "Vary": "Origin" };
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: cors });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Método não permitido" }, 405);
  try {
    const body = await req.json();
    const action = String(body.action || "");

    if(action==="signup_owner")return reply({error:"Novas lojas são liberadas pela administração. Entre em contato pelo WhatsApp (91) 98485-5557."},403);

    if (action === "public_catalog") {
      const tenantId = await getPublicTenantId(body.storeSlug);
      const { error: expireError } = await db.rpc("wm_expire_store_reservations", { p_tenant_id: tenantId });
      if (expireError) throw expireError;
      const [{ data: settings, error: settingsError }, { data: products, error: productsError }, {data:tenantProfile,error:profileError}] = await Promise.all([
        db.from("wm_store_settings").select("store_name,whatsapp,store_enabled,logo_url,logo_path,primary_color,accent_color,slogan").eq("tenant_id", tenantId).maybeSingle(),
        db.from("wm_products").select("id,name,brand,sale_price,stock,photo_path,photo_path_secondary,catalog_image_url").eq("tenant_id", tenantId).gt("sale_price", 0).gt("stock", 0).order("name"),
        db.from("wm_tenants").select("business_activity,business_segment").eq("id",tenantId).single()
      ]);
      if (settingsError) throw settingsError;
      if (productsError) throw productsError;
      if (profileError) throw profileError;
      if (!settings) throw new Error("Configurações da loja WM Vendas não encontradas.");
      const catalog = await Promise.all((products || []).map(async (p: any) => {
        const [primary, secondary] = await Promise.all([
          p.photo_path ? db.storage.from("wm-product-images").createSignedUrl(p.photo_path, 3600) : Promise.resolve({ data: null }),
          p.photo_path_secondary ? db.storage.from("wm-product-images").createSignedUrl(p.photo_path_secondary, 3600) : Promise.resolve({ data: null })
        ]);
        return { id:p.id, name:p.name, brand:p.brand, price:Number(p.sale_price), stock:p.stock,
          photoUrl:primary.data?.signedUrl || p.catalog_image_url || null,
          photoUrl2:secondary.data?.signedUrl || null };
      }));
      const logoUrl=settings.logo_path?(await db.storage.from("wm-store-assets").createSignedUrl(settings.logo_path,3600)).data?.signedUrl||null:settings.logo_url||null;
      return reply({ store: { name: settings.store_name, whatsapp: settings.whatsapp, enabled: settings.store_enabled,logoUrl,primaryColor:settings.primary_color,accentColor:settings.accent_color,slogan:settings.slogan,activity:tenantProfile.business_activity,segment:tenantProfile.business_segment }, products: catalog });
    }

    if (action === "create_store_order") {
      const tenantId = await getPublicTenantId(body.storeSlug);
      const paymentMethod = String(body.paymentMethod || "pix");
      if (!["pix", "reservation", "deposit"].includes(paymentMethod)) return reply({ error: "Forma de pagamento inválida." }, 400);
      const depositPercent = paymentMethod === "deposit" ? Number(body.depositPercent) : null;
      if (paymentMethod === "deposit" && ![20, 30].includes(depositPercent as number)) return reply({ error: "Escolha uma entrada de 20% ou 30%." }, 400);
      const { data: settings, error: settingsError } = await db.from("wm_store_settings").select("*").eq("tenant_id", tenantId).maybeSingle();
      if (settingsError) throw settingsError;
      if (!settings) throw new Error("Configurações da loja não encontradas.");
      if (!settings.store_enabled) return reply({ error: "A loja está temporariamente fechada." }, 503);
      if (paymentMethod === "pix" && !String(settings.pix_key || "").trim()) return reply({ error: "O PIX da loja ainda não foi configurado." }, 503);
      const orderClientKey = await sha((req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown") + "|" + (req.headers.get("user-agent") || ""));
      const orderWindow = new Date(Date.now() - 60 * 60_000).toISOString();
      const { count: recentOrders } = await db.from("wm_store_order_attempts").select("*", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("client_key", orderClientKey).gte("attempted_at", orderWindow);
      if ((recentOrders || 0) >= 10) return reply({ error: "Muitos pedidos neste aparelho. Tente novamente mais tarde." }, 429);
      const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
      const { data: order, error: orderError } = await db.rpc("wm_create_store_order_v2", {
        p_tenant_id: tenantId,
        p_customer_name: String(body.customerName || ""),
        p_phone: String(body.phone || ""),
        p_delivery_type: String(body.deliveryType || "retirada"),
        p_address: String(body.address || ""),
        p_payment_method: paymentMethod,
        p_items: items
      });
      if (orderError) return reply({ error: orderError.message }, 400);
      await db.from("wm_store_order_attempts").insert({ tenant_id: tenantId, client_key: orderClientKey });
      const reference = `WM${order.id}`;
      const total = Number(order.total);
      const depositAmount = paymentMethod === "deposit" ? Math.round(total * (depositPercent as number)) / 100 : null;
      const balanceDue = depositAmount === null ? null : Math.round((total - depositAmount) * 100) / 100;
      const pixAmount = paymentMethod === "deposit" ? depositAmount : total;
      const pixPayload = ["pix", "deposit"].includes(paymentMethod)
        ? buildPixPayload(String(settings.pix_key), String(settings.pix_holder_name), String(settings.pix_city), Number(pixAmount), reference)
        : null;
      if (pixPayload || paymentMethod === "deposit") {
        const { error: updateError } = await db.from("wm_store_orders").update({
          pix_payload: pixPayload,
          deposit_percent: depositPercent,
          deposit_amount: depositAmount,
          balance_due: balanceDue,
          updated_at: new Date().toISOString()
        }).eq("id", order.id).eq("tenant_id", tenantId);
        if (updateError) throw updateError;
      }
      return reply({
        order: { id: order.id, publicId: order.publicId, total, reference, status: order.status, paymentMethod, depositPercent, depositAmount, balanceDue },
        pix: pixPayload ? { key: settings.pix_key, holder: settings.pix_holder_name, payload: pixPayload } : null,
        whatsapp: settings.whatsapp
      }, 201);
    }
    if (action === "signup_owner") {
      const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),ownerName=String(body.ownerName||"").trim(),storeName=String(body.storeName||"").trim(),phone=String(body.phone||"").trim();
      const signupKey=await sha((req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")||"unknown")+"|"+(req.headers.get("user-agent")||""));
      const signupSince=new Date(Date.now()-60*60_000).toISOString();
      const {count:signupCount}=await db.from("wm_signup_attempts").select("*",{count:"exact",head:true}).eq("client_key",signupKey).gte("attempted_at",signupSince);
      if((signupCount||0)>=3)return reply({error:"Muitas tentativas de cadastro. Aguarde uma hora."},429);
      let slug=tenantSlug(String(body.slug||storeName));
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||ownerName.length<2||storeName.length<2)return reply({error:"Informe nome, loja, e-mail válido e senha com pelo menos 8 caracteres."},400);
      if(slug.length<3)return reply({error:"Escolha um nome de loja com pelo menos 3 caracteres."},400);
      const {data:slugExists}=await db.from("wm_tenants").select("id").eq("slug",slug).maybeSingle();
      if(slugExists)slug=`${slug}-${crypto.randomUUID().slice(0,5)}`;
      const {data:signupAttempt}=await db.from("wm_signup_attempts").insert({client_key:signupKey}).select("id").single();
      const {data:created,error:createError}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name:ownerName}});
      if(createError)return reply({error:createError.message.includes("already")?"Este e-mail já possui uma conta.":"Não foi possível criar a conta."},400);
      const userId=created.user?.id;
      if(!userId)return reply({error:"Não foi possível criar a conta."},500);
      let tenantId="";
      try{
        const {data:tenant,error:tenantError}=await db.from("wm_tenants").insert({slug,name:storeName,owner_name:ownerName,owner_phone:phone,plan_code:"trial",subscription_status:"trialing",trial_ends_at:new Date(Date.now()+14*86400_000).toISOString(),limits:{users:3,products:500,customers:500,monthly_orders:1000}}).select("id").single();
        if(tenantError)throw tenantError;tenantId=tenant.id;
        const {data:member,error:memberError}=await db.from("wm_tenant_members").insert({tenant_id:tenantId,user_id:userId,email,role:"owner",active:true}).select("id").single();
        if(memberError)throw memberError;
        const {error:settingsError}=await db.from("wm_store_settings").insert({tenant_id:tenantId,store_name:storeName,pix_holder_name:ownerName,whatsapp:phone,store_enabled:true});
        if(settingsError)throw settingsError;
        const token=randomToken();await db.from("wm_sessions").insert({tenant_id:tenantId,user_id:userId,member_id:member.id,role:"owner",token_hash:await sha(token),expires_at:new Date(Date.now()+30*86400_000).toISOString()});
        if(signupAttempt)await db.from("wm_signup_attempts").update({succeeded:true}).eq("id",signupAttempt.id);
        return reply({token,account:{tenantId,storeName,slug,ownerName,role:"owner",storeUrl:`/loja?loja=${slug}`}},201);
      }catch(error){if(tenantId)await db.from("wm_tenants").delete().eq("id",tenantId);await db.auth.admin.deleteUser(userId);throw error}
    }
    if (action === "platform_bootstrap_admin") {
      const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),pin=String(body.pin||"");
      if(!/^\d{6}$/.test(pin)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12)return reply({error:"Informe PIN de 6 números, e-mail válido e senha com pelo menos 12 caracteres."},400);
      const key=await sha((req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")||"unknown")+"|platform-bootstrap|"+(req.headers.get("user-agent")||""));
      const since=new Date(Date.now()-15*60_000).toISOString();
      const {count:attempts}=await db.from("wm_login_attempts").select("*",{count:"exact",head:true}).eq("client_key",key).eq("succeeded",false).gte("attempted_at",since);
      if((attempts||0)>=5)return reply({error:"Muitas tentativas. Aguarde 15 minutos."},429);
      const {count:admins,error:countError}=await db.from("wm_platform_admins").select("*",{count:"exact",head:true});
      if(countError)throw countError;if((admins||0)>0)return reply({error:"A configuração inicial já foi utilizada. Entre com seu e-mail e senha."},409);
      const {data:valid,error:pinError}=await db.rpc("wm_verify_pin",{p_pin:pin});if(pinError)throw pinError;
      await db.from("wm_login_attempts").insert({client_key:key,succeeded:!!valid});if(!valid)return reply({error:"PIN incorreto."},401);
      let userId:string|null=null;
      try {
        const {data:created,error:createError}=await db.auth.admin.createUser({email,password,email_confirm:true});
        if(createError||!created.user)throw createError||new Error("Falha ao criar conta administrativa.");userId=created.user.id;
        const {error:adminError}=await db.from("wm_platform_admins").insert({user_id:userId,active:true,is_root:true});if(adminError)throw adminError;
        const tenantId=await getWmTenantId(),token=randomToken();
        const {error:sessionError}=await db.from("wm_sessions").insert({tenant_id:tenantId,user_id:userId,member_id:null,role:"owner",token_hash:await sha(token),expires_at:new Date(Date.now()+30*86400_000).toISOString()});if(sessionError)throw sessionError;
        await audit({tenantId,userId,memberId:null,role:"owner"},"platform.bootstrap_completed","platform_admin",userId,{email,isRoot:true});
        const {data:tenant,error:tenantError}=await db.from("wm_tenants").select("id,name,slug,owner_name,business_activity,business_segment,subscription_status,subscription_due_at,grace_until,monthly_price").eq("id",tenantId).single();if(tenantError)throw tenantError;
        return reply({token,account:{tenantId:tenant.id,storeName:tenant.name,slug:tenant.slug,ownerName:tenant.owner_name||"",role:"owner",isPlatformAdmin:true,businessActivity:tenant.business_activity,businessSegment:tenant.business_segment,hasIndividualLogin:true,subscription:{status:tenant.subscription_status,dueAt:tenant.subscription_due_at,graceUntil:tenant.grace_until,monthlyPrice:Number(tenant.monthly_price||0)},storeUrl:`/loja?loja=${tenant.slug}`}},201);
      } catch(error) {
        if(userId){await db.from("wm_platform_admins").delete().eq("user_id",userId);await db.from("wm_sessions").delete().eq("user_id",userId);await db.auth.admin.deleteUser(userId);}throw error;
      }
    }
    if (action === "email_login") {
      const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||"");
      const key=await sha((req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")||"unknown")+"|email|"+(req.headers.get("user-agent")||""));
      const since=new Date(Date.now()-15*60_000).toISOString();
      const {count:attempts}=await db.from("wm_login_attempts").select("*",{count:"exact",head:true}).eq("client_key",key).eq("succeeded",false).gte("attempted_at",since);
      if((attempts||0)>=5)return reply({error:"Muitas tentativas. Aguarde 15 minutos."},429);
      const {data:auth,error:authError}=await authClient.auth.signInWithPassword({email,password});
      await db.from("wm_login_attempts").insert({client_key:key,succeeded:!authError&&!!auth.user});
      if(authError||!auth.user)return reply({error:"E-mail ou senha incorretos."},401);
      const {data:admin,error:adminError}=await db.from("wm_platform_admins").select("user_id").eq("user_id",auth.user.id).eq("active",true).maybeSingle();if(adminError)throw adminError;
      if(admin){
        const tenantId=await getWmTenantId();const {data:tenant,error:tenantError}=await db.from("wm_tenants").select("id,name,slug,owner_name,business_activity,business_segment,subscription_status,subscription_due_at,grace_until,monthly_price").eq("id",tenantId).single();if(tenantError)throw tenantError;
        const token=randomToken();const {error:sessionError}=await db.from("wm_sessions").insert({tenant_id:tenantId,user_id:auth.user.id,member_id:null,role:"owner",token_hash:await sha(token),expires_at:new Date(Date.now()+30*86400_000).toISOString()});if(sessionError)throw sessionError;
        return reply({token,account:{tenantId:tenant.id,storeName:tenant.name,slug:tenant.slug,ownerName:tenant.owner_name||"",role:"owner",isPlatformAdmin:true,businessActivity:tenant.business_activity,businessSegment:tenant.business_segment,hasIndividualLogin:true,subscription:{status:tenant.subscription_status,dueAt:tenant.subscription_due_at,graceUntil:tenant.grace_until,monthlyPrice:Number(tenant.monthly_price||0)},storeUrl:`/loja?loja=${tenant.slug}`}});
      }
      const {data:member,error:memberError}=await db.from("wm_tenant_members").select("id,tenant_id,role,wm_tenants!inner(name,slug,active,subscription_status,trial_ends_at,grace_until,subscription_due_at)").eq("user_id",auth.user.id).eq("active",true).eq("wm_tenants.active",true).limit(1).maybeSingle();
      if(memberError)throw memberError;if(!member)return reply({error:"Sua conta não está vinculada a uma loja ativa."},403);
      if(!tenantCanOperate(member.wm_tenants))return reply({error:"Acesso temporariamente bloqueado. Entre em contato para regularizar sua mensalidade.",code:"SUBSCRIPTION_BLOCKED",whatsapp:"5591984855557",subscription:{status:member.wm_tenants?.subscription_status,dueAt:member.wm_tenants?.subscription_due_at}},402);
      const token=randomToken();await db.from("wm_sessions").insert({tenant_id:member.tenant_id,user_id:auth.user.id,member_id:member.id,role:member.role,token_hash:await sha(token),expires_at:new Date(Date.now()+30*86400_000).toISOString()});
      return reply({token,account:{tenantId:member.tenant_id,storeName:member.wm_tenants?.name,slug:member.wm_tenants?.slug,role:member.role,storeUrl:`/loja?loja=${member.wm_tenants?.slug}`}});
    }
    if (action === "login") {
      const pin = String(body.pin || "");
      if (!/^\d{6}$/.test(pin)) return reply({ error: "Digite os 6 números do PIN." }, 400);
      const clientKey = await sha((req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown") + "|" + (req.headers.get("user-agent") || ""));
      const since = new Date(Date.now() - 15 * 60_000).toISOString();
      const { count } = await db.from("wm_login_attempts").select("*", { count: "exact", head: true }).eq("client_key", clientKey).eq("succeeded", false).gte("attempted_at", since);
      if ((count || 0) >= 5) return reply({ error: "Muitas tentativas. Aguarde 15 minutos." }, 429);
      const { data: valid, error: verifyError } = await db.rpc("wm_verify_pin", { p_pin: pin });
      if (verifyError) throw verifyError;
      await db.from("wm_login_attempts").insert({ client_key: clientKey, succeeded: !!valid });
      if (!valid) return reply({ error: "PIN incorreto." }, 401);
      const token = randomToken();
      await db.from("wm_sessions").insert({ token_hash: await sha(token), expires_at: new Date(Date.now() + 30 * 86400_000).toISOString() });
      return reply({ token });
    }
    const session = await requireSession(req);
    if (!session) return reply({ error: "Sessão expirada. Entre novamente." }, 401);
    const sessionTenantId = session.tenantId;
    const sessionRole=session.role||"owner";
    if(!canRun(sessionRole,action))return reply({error:"Seu perfil não tem permissão para realizar esta ação."},403);
    const wmTenantId=await getWmTenantId();
    let platformAdmin=false;
    if(session.userId){const {data:adminRow,error:adminLookupError}=await db.from("wm_platform_admins").select("user_id").eq("user_id",session.userId).eq("active",true).maybeSingle();if(adminLookupError)throw adminLookupError;platformAdmin=!!adminRow;}
    const {data:billingTenant,error:billingError}=await db.from("wm_tenants").select("name,slug,owner_name,subscription_status,trial_ends_at,subscription_due_at,grace_until,monthly_price,business_activity,business_segment").eq("id",sessionTenantId).single();
    if(billingError)throw billingError;
    if(!platformAdmin&&!tenantCanOperate(billingTenant))return reply({error:"Acesso temporariamente bloqueado. Regularize sua mensalidade para continuar.",code:"SUBSCRIPTION_BLOCKED",whatsapp:"5591984855557",subscription:{status:billingTenant.subscription_status,dueAt:billingTenant.subscription_due_at}},402);
    if (action === "session_check") {
      return reply({authenticated:true,account:{tenantId:sessionTenantId,storeName:billingTenant?.name||"WM Vendas",slug:billingTenant?.slug||"wm-vendas",ownerName:billingTenant?.owner_name||"",role:session.role||"owner",businessActivity:billingTenant.business_activity,businessSegment:billingTenant.business_segment,hasIndividualLogin:!!session.userId,isPlatformAdmin:platformAdmin,subscription:{status:billingTenant.subscription_status,dueAt:billingTenant.subscription_due_at,graceUntil:billingTenant.grace_until,monthlyPrice:Number(billingTenant.monthly_price||0)},storeUrl:`/loja?loja=${billingTenant?.slug||"wm-vendas"}`}});
    }
    if(action==="platform_list_tenants"){
      if(!platformAdmin)return reply({error:"Acesso exclusivo da administração WM Vendas."},403);
      const {data:tenants,error}=await db.from("wm_tenants").select("id,slug,name,owner_name,owner_phone,plan_code,subscription_status,trial_ends_at,subscription_due_at,grace_until,monthly_price,billing_notes,active,created_at,business_activity,business_segment,wm_tenant_members(email,active)").order("created_at",{ascending:false});
      if(error)throw error;
      return reply({tenants:(tenants||[]).map((tenant:any)=>({...tenant,monthlyPrice:Number(tenant.monthly_price||0),ownerEmail:(tenant.wm_tenant_members||[]).find((member:any)=>member.active)?.email||""}))});
    }
    if(action==="platform_create_tenant"){
      if(!platformAdmin)return reply({error:"Acesso exclusivo da administração WM Vendas."},403);
      const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),ownerName=String(body.ownerName||"").trim(),storeName=String(body.storeName||"").trim(),phone=String(body.phone||"").trim(),monthlyPrice=Math.max(0,Number(body.monthlyPrice||0)),dueAt=String(body.dueAt||"")||null,planCode=String(body.planCode||"essencial").slice(0,30);
      const profile=businessProfile(body.businessActivity,body.businessSegment);if(!profile)return reply({error:"Escolha uma atividade e um segmento compatíveis."},400);
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||ownerName.length<2||storeName.length<2)return reply({error:"Informe loja, responsável, e-mail válido e senha com pelo menos 8 caracteres."},400);
      let slug=tenantSlug(String(body.slug||storeName));if(slug.length<3)return reply({error:"O endereço da loja precisa ter pelo menos 3 caracteres."},400);
      const {data:existing}=await db.from("wm_tenants").select("id").eq("slug",slug).maybeSingle();if(existing)slug=`${slug}-${crypto.randomUUID().slice(0,5)}`;
      const {data:created,error:createError}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name:ownerName}});if(createError)return reply({error:createError.message.includes("already")?"Este e-mail já possui uma conta.":"Não foi possível criar o acesso."},400);
      const userId=created.user?.id;if(!userId)return reply({error:"Não foi possível criar o acesso."},500);let tenantId="";
      try{
        const graceUntil=dueAt?new Date(new Date(dueAt+"T23:59:59Z").getTime()+3*86400_000).toISOString():null;
        const {data:tenant,error:tenantError}=await db.from("wm_tenants").insert({slug,name:storeName,owner_name:ownerName,owner_phone:phone,business_activity:profile.activity,business_segment:profile.segment,plan_code:planCode,subscription_status:"active",monthly_price:monthlyPrice,subscription_due_at:dueAt?dueAt+"T23:59:59Z":null,grace_until:graceUntil,limits:{users:5,products:500,customers:500,monthly_orders:1000}}).select("id").single();if(tenantError)throw tenantError;tenantId=tenant.id;
        const {data:member,error:memberError}=await db.from("wm_tenant_members").insert({tenant_id:tenantId,user_id:userId,name:ownerName,email,role:"owner",active:true}).select("id").single();if(memberError)throw memberError;
        const {error:settingsError}=await db.from("wm_store_settings").insert({tenant_id:tenantId,store_name:storeName,pix_holder_name:ownerName,whatsapp:phone,store_enabled:true});if(settingsError)throw settingsError;
        await audit(session,"platform.tenant_created","tenant",tenantId,{email,storeName,monthlyPrice,dueAt});
        return reply({message:"Lojista criado com acesso liberado.",tenant:{id:tenantId,slug,email,storeUrl:`/loja?loja=${slug}`}},201);
      }catch(error){if(tenantId)await db.from("wm_tenants").delete().eq("id",tenantId);await db.auth.admin.deleteUser(userId);throw error}
    }
    if(action==="platform_update_tenant"){
      if(!platformAdmin)return reply({error:"Acesso exclusivo da administração WM Vendas."},403);
      const id=String(body.id||""),status=String(body.status||"");if(!id||!["trialing","active","past_due","suspended","cancelled"].includes(status))return reply({error:"Loja ou situação inválida."},400);if(id===wmTenantId&&status!=="active")return reply({error:"A loja principal WM Vendas não pode ser bloqueada."},400);
      const profile=businessProfile(body.businessActivity,body.businessSegment);if(!profile)return reply({error:"Escolha uma atividade e um segmento compatíveis."},400);
      const dueAt=String(body.dueAt||"")||null,graceDays=Math.max(0,Math.min(30,Number(body.graceDays||3))),monthlyPrice=Math.max(0,Number(body.monthlyPrice||0));
      const graceUntil=dueAt?new Date(new Date(dueAt+"T23:59:59Z").getTime()+graceDays*86400_000).toISOString():null;
      const {error}=await db.from("wm_tenants").update({business_activity:profile.activity,business_segment:profile.segment,plan_code:String(body.planCode||"essencial").slice(0,30),subscription_status:status,monthly_price:monthlyPrice,subscription_due_at:dueAt?dueAt+"T23:59:59Z":null,grace_until:graceUntil,blocked_at:["suspended","cancelled"].includes(status)?new Date().toISOString():null,billing_notes:String(body.notes||"").slice(0,500),updated_at:new Date().toISOString()}).eq("id",id);if(error)throw error;
      if(["suspended","cancelled"].includes(status))await db.from("wm_sessions").delete().eq("tenant_id",id);
      await audit(session,"platform.subscription_updated","tenant",id,{status,monthlyPrice,dueAt,graceDays});
      return reply({message:status==="active"?"Acesso liberado com sucesso.":status==="past_due"?"Loja marcada como pagamento pendente.":"Acesso da loja atualizado."});
    }
    if(action==="team_list"){
      const [{data:tenant,error:tenantError},{data:members,error},{data:sessions,error:sessionsError},{data:events,error:eventsError}]=await Promise.all([
        db.from("wm_tenants").select("limits").eq("id",sessionTenantId).single(),
        db.from("wm_tenant_members").select("id,user_id,name,email,role,active,created_at,updated_at").eq("tenant_id",sessionTenantId).order("created_at"),
        db.from("wm_sessions").select("member_id,last_seen_at,created_at").eq("tenant_id",sessionTenantId).not("member_id","is",null).order("last_seen_at",{ascending:false}).limit(100),
        db.from("wm_audit_events").select("id,event_type,entity_type,entity_id,metadata,created_at").eq("tenant_id",sessionTenantId).order("created_at",{ascending:false}).limit(20)
      ]);
      if(error)throw error;if(tenantError)throw tenantError;if(sessionsError)throw sessionsError;if(eventsError)throw eventsError;
      const lastSeen=new Map<string,string>();for(const item of sessions||[]){if(item.member_id&&!lastSeen.has(item.member_id))lastSeen.set(item.member_id,item.last_seen_at||item.created_at)}
      return reply({members:(members||[]).map((m:any)=>({id:m.id,name:m.name||m.email||"Usuário",email:m.email||"",role:m.role,active:m.active,createdAt:m.created_at,updatedAt:m.updated_at,lastSeenAt:lastSeen.get(m.id)||null,current:m.id===session.memberId})),events:(events||[]).map((e:any)=>({id:e.id,type:e.event_type,entityType:e.entity_type,entityId:e.entity_id,createdAt:e.created_at,actorEmail:e.metadata?.email||null})),limit:Number(tenant.limits?.users||5),hasIndividualLogin:!!session.userId});
    }
    if(action==="create_team_member"){
      const name=String(body.name||"").trim(),email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),role=String(body.role||"seller");
      if(name.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<8||!["admin","seller","viewer"].includes(role))return reply({error:"Informe nome, e-mail, senha com 8 caracteres e perfil válido."},400);
      if(sessionRole!=="owner"&&role==="admin")return reply({error:"Somente o proprietário pode criar administradores."},403);
      const [{count},{data:tenant,error:tenantError}]=await Promise.all([db.from("wm_tenant_members").select("*",{count:"exact",head:true}).eq("tenant_id",sessionTenantId).eq("active",true),db.from("wm_tenants").select("limits").eq("id",sessionTenantId).single()]);
      if(tenantError)throw tenantError;const limit=Number(tenant.limits?.users||5);if((count||0)>=limit)return reply({error:`Limite de ${limit} usuários ativos atingido.`},409);
      const existing=await db.from("wm_tenant_members").select("id").eq("tenant_id",sessionTenantId).eq("email",email).maybeSingle();
      if(existing.data)return reply({error:"Este e-mail já pertence à equipe."},409);
      const {data:created,error:authError}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name}});
      if(authError||!created.user)return reply({error:authError?.message||"Não foi possível criar o acesso."},400);
      const {data:member,error}=await db.from("wm_tenant_members").insert({tenant_id:sessionTenantId,user_id:created.user.id,name,email,role,active:true,created_by:session.memberId}).select("id").single();
      if(error){await db.auth.admin.deleteUser(created.user.id);throw error}
      await audit(session,"team.member_created","tenant_member",member.id,{name,email,role});
      return reply({message:"Usuário criado. Ele já pode entrar com e-mail e senha."},201);
    }
    if(action==="update_team_member"){
      const id=String(body.id||""),role=String(body.role||"seller"),active=body.active!==false;
      if(!id||!["admin","seller","viewer"].includes(role))return reply({error:"Usuário ou perfil inválido."},400);
      if(id===session.memberId&&!active)return reply({error:"Você não pode bloquear o próprio acesso."},400);
      const {data:target,error:findError}=await db.from("wm_tenant_members").select("id,user_id,role,email").eq("tenant_id",sessionTenantId).eq("id",id).maybeSingle();
      if(findError)throw findError;if(!target)return reply({error:"Usuário não encontrado."},404);
      if(target.role==="owner")return reply({error:"O proprietário não pode ser alterado."},403);
      if(sessionRole!=="owner"&&(target.role==="admin"||role==="admin"))return reply({error:"Somente o proprietário pode alterar administradores."},403);
      const {error}=await db.from("wm_tenant_members").update({role,active,updated_at:new Date().toISOString()}).eq("tenant_id",sessionTenantId).eq("id",id);if(error)throw error;
      await db.from("wm_sessions").update({role}).eq("tenant_id",sessionTenantId).eq("member_id",id);
      if(!active)await db.from("wm_sessions").delete().eq("tenant_id",sessionTenantId).eq("member_id",id);
      await audit(session,"team.member_updated","tenant_member",id,{email:target.email,role,active});
      return reply({message:active?"Permissões atualizadas.":"Usuário bloqueado e sessões encerradas."});
    }
    if(action==="change_password"){
      const password=String(body.password||"");if(!session.userId)return reply({error:"Contas com PIN não possuem senha individual."},400);if(password.length<8)return reply({error:"A nova senha precisa ter pelo menos 8 caracteres."},400);
      const {error}=await db.auth.admin.updateUserById(session.userId,{password});if(error)throw error;await audit(session,"account.password_changed","user",session.userId);return reply({message:"Senha alterada com segurança."});
    }
    if (action === "barcode_lookup") {
      const barcode=String(body.barcode||"").trim();
      if(!/^[A-Za-z0-9._-]{4,40}$/.test(barcode))return reply({error:"Código de barras inválido."},400);
      const tenantId=sessionTenantId;
      const {data:owned,error:ownedError}=await db.from("wm_products").select("id,name,brand,cost_price,sale_price,stock,photo_path,photo_path_secondary,catalog_image_url").eq("tenant_id",tenantId).eq("barcode",barcode).maybeSingle();
      if(ownedError)throw ownedError;
      if(owned){
        let imageUrl=null, imageUrl2=null;
        if(owned.photo_path)imageUrl=(await db.storage.from("wm-product-images").createSignedUrl(owned.photo_path,3600)).data?.signedUrl||null;
        if(owned.photo_path_secondary)imageUrl2=(await db.storage.from("wm-product-images").createSignedUrl(owned.photo_path_secondary,3600)).data?.signedUrl||null;
        return reply({found:true,registered:true,product:{id:owned.id,barcode,name:owned.name,brand:owned.brand,costPrice:Number(owned.cost_price),salePrice:Number(owned.sale_price),stock:Number(owned.stock),category:"Outros",imageUrl:imageUrl||owned.catalog_image_url||null,imageUrl2,source:"Estoque da loja"}});
      }
      const {data:catalog,error:catalogError}=await db.from("wm_product_catalog").select("barcode,name,brand,category,image_url,source").eq("barcode",barcode).maybeSingle();
      if(catalogError)throw catalogError;
      if(!catalog)return reply({found:false});
      return reply({found:true,product:{barcode:catalog.barcode,name:catalog.name,brand:catalog.brand,category:catalog.category,imageUrl:catalog.image_url,source:catalog.source}});
    }
    if (action === "finance_report") {
      const tenantId = sessionTenantId;
      const requestedStart = String(body.startDate || "");
      const startDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedStart)
        ? requestedStart
        : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString().slice(0,10);
      const [cash, sales, paymentRows, pendingReceivables, paidBills, loans, loanInstallments, loanPayments, loanPolicy] = await Promise.all([
        db.from("wm_cash_entries").select("id,kind,category,description,amount,payment_method,occurred_at,source_type,source_id").eq("tenant_id",tenantId).gte("occurred_at",startDate).limit(300),
        db.from("wm_sales").select("id,receipt_code,customer_id,quantity,total,discount,cost_total,payment_method,installments,sold_at,description,wm_products(name,sale_price),wm_customers(name,phone)").eq("tenant_id",tenantId).gte("sold_at",startDate),
        db.from("wm_receivable_payments").select("id,receivable_id,customer_id,amount,paid_at,payment_method,notes,wm_customers(name,phone),wm_receivables(sale_id,installment_number,amount,due_date)").eq("tenant_id",tenantId).gte("paid_at",startDate).order("paid_at",{ascending:false}),
        db.from("wm_receivables").select("id,sale_id,amount,due_date,paid_at,status,installment_number,wm_customers(name)").eq("tenant_id",tenantId).eq("status","pending").order("due_date"),
        db.from("wm_supplier_bills").select("id,amount,paid_at,supplier_name").eq("tenant_id",tenantId).eq("status","paid").gte("paid_at",startDate),
        db.from("wm_loans").select("id,customer_id,principal,interest_rate,interest_amount,total_amount,start_date,due_date,installments,frequency,status,notes,grace_days,late_penalty_rate,late_interest_daily_rate,late_interest_compound,late_charge_cap_rate,wm_customers(name,phone)").eq("tenant_id",tenantId).order("created_at",{ascending:false}).limit(200),
        db.from("wm_loan_installments").select("id,loan_id,installment_number,due_date,amount,status,paid_at").eq("tenant_id",tenantId).order("due_date"),
        db.from("wm_loan_payments").select("id,loan_id,installment_id,customer_id,amount,paid_at,payment_method,notes,payment_type,wm_customers(name,phone)").eq("tenant_id",tenantId).order("paid_at",{ascending:false}),
        db.rpc("wm_get_loan_policy",{p_tenant_id:tenantId})
      ]);
      for (const result of [cash,sales,paymentRows,pendingReceivables,paidBills,loans,loanInstallments,loanPayments]) if (result.error) throw result.error;
      if (loanPolicy.error) throw loanPolicy.error;

      const cashRows = cash.data || [];
      const manual = cashRows.filter((item:any)=>!["receivable_payment","loan","loan_payment"].includes(item.source_type));
      const saleRows = sales.data || [];
      const paidRows = paymentRows.data || [];
      const pendingRows = pendingReceivables.data || [];
      const billRows = paidBills.data || [];
      const loanRows = loans.data || [];
      const loanInstallmentRows = loanInstallments.data || [];
      const loanPaymentRows = loanPayments.data || [];
      const instantRows = saleRows.filter((sale:any)=>sale.payment_method!=="parcelado");
      const instantSales = instantRows.reduce((sum:number,sale:any)=>sum+Number(sale.total),0);
      const installmentReceipts = paidRows.reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const loanReceipts = loanPaymentRows.filter((item:any)=>String(item.paid_at||"")>=startDate).reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const outstanding = pendingRows.reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const loanOutstanding = loanInstallmentRows.reduce((sum:number,item:any)=>{ const loan=loanRows.find((l:any)=>Number(l.id)===Number(item.loan_id)); if(!loan || item.status!=="pending") return sum; const rows=loanPaymentRows.filter((p:any)=>Number(p.installment_id)===Number(item.id)); const paid=rows.filter((p:any)=>String(p.payment_type||"normal")!=="interest_only").reduce((s:number,p:any)=>s+Number(p.amount),0); const interestPaid=rows.filter((p:any)=>String(p.payment_type||"normal")==="interest_only").reduce((s:number,p:any)=>s+Number(p.amount),0); return sum+loanLateCharges(loan,item,paid,interestPaid).totalDue; },0);
      const loanPrincipalActive = loanRows.filter((l:any)=>l.status==="active").reduce((sum:number,l:any)=>sum+Number(l.principal),0);
      const loanOutflow = cashRows.filter((item:any)=>item.source_type==="loan" && item.kind==="expense").reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const manualIncome = manual.filter((item:any)=>item.kind==="income").reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const manualExpense = manual.filter((item:any)=>item.kind==="expense").reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const supplierExpense = billRows.reduce((sum:number,item:any)=>sum+Number(item.amount),0);
      const totalSales = saleRows.reduce((sum:number,sale:any)=>sum+Number(sale.total),0);
      const costOfGoods = saleRows.reduce((sum:number,sale:any)=>sum+Number(sale.cost_total),0);
      const income = instantSales + installmentReceipts + loanReceipts + manualIncome;
      const expenses = manualExpense + supplierExpense;
      const movements = [
        ...manual.map((item:any)=>({id:`manual-${item.id}`,kind:item.kind,category:item.category,description:item.description,amount:Number(item.amount),paymentMethod:item.payment_method,occurredAt:item.occurred_at})),
        ...cashRows.filter((item:any)=>item.source_type==="loan").map((item:any)=>({id:`loan-${item.id}`,kind:"expense",category:"Empréstimo concedido",description:item.description,amount:Number(item.amount),paymentMethod:item.payment_method,occurredAt:item.occurred_at})),
        ...instantRows.map((sale:any)=>({id:`sale-${sale.id}`,kind:"income",category:"Venda",description:sale.wm_products?.name||"Venda à vista",amount:Number(sale.total),paymentMethod:sale.payment_method,occurredAt:sale.sold_at})),
        ...paidRows.map((item:any)=>({id:`received-${item.id}`,kind:"income",category:"Parcela recebida",description:`${item.wm_customers?.name||"Cliente"} - parcela ${item.wm_receivables?.installment_number||""}`.trim(),amount:Number(item.amount),paymentMethod:item.payment_method||"outro",occurredAt:item.paid_at,sourceType:"receivable_payment",sourceId:item.id})),
        ...loanPaymentRows.filter((item:any)=>String(item.paid_at||"")>=startDate).map((item:any)=>({id:`loan-payment-${item.id}`,kind:"income",category:"Empréstimo recebido",description:`${item.wm_customers?.name||"Cliente"} - parcela ${item.loan_id ? item.loan_id : ""}`.trim(),amount:Number(item.amount),paymentMethod:item.payment_method||"outro",occurredAt:item.paid_at,sourceType:"loan_payment",sourceId:item.id})),
        ...pendingRows.map((item:any)=>({id:`pending-${item.id}`,kind:"pending",category:"A receber",description:`${item.wm_customers?.name||"Cliente"} - parcela ${item.installment_number}`,amount:Number(item.amount),paymentMethod:"parcelado",occurredAt:`${item.due_date}T12:00:00Z`})),
        ...loanInstallmentRows.filter((item:any)=>item.status==="pending").map((item:any)=>({id:`loan-pending-${item.id}`,kind:"pending",category:"Empréstimo a receber",description:`Empréstimo #${item.loan_id} - parcela ${item.installment_number}`,amount:Number(item.amount),paymentMethod:"empréstimo",occurredAt:`${item.due_date}T12:00:00Z`})),
        ...billRows.map((item:any)=>({id:`bill-${item.id}`,kind:"expense",category:"Fornecedor",description:item.supplier_name||"Boleto pago",amount:Number(item.amount),paymentMethod:"boleto",occurredAt:item.paid_at}))
      ].sort((a:any,b:any)=>new Date(b.occurredAt).getTime()-new Date(a.occurredAt).getTime()).slice(0,300);

      const receiptMap = new Map<string,any>();
      for (const sale of saleRows as any[]) {
        const code = String(sale.receipt_code || `sale-${sale.id}`);
        if (!receiptMap.has(code)) receiptMap.set(code,{receiptCode:code,firstSaleId:Number(sale.id),customerName:sale.wm_customers?.name||"Cliente avulso",customerPhone:sale.wm_customers?.phone||"",subtotal:0,discount:0,total:0,paymentMethod:sale.payment_method||"",installments:Number(sale.installments||1),soldAt:sale.sold_at,items:[],installmentDates:[]});
        const receipt=receiptMap.get(code),quantity=Number(sale.quantity||1),lineTotal=Number(sale.total||0),discount=Number(sale.discount||0),unitPrice=Number(sale.wm_products?.sale_price||0);
        receipt.firstSaleId=Math.min(receipt.firstSaleId,Number(sale.id));receipt.subtotal+=sale.wm_products?unitPrice*quantity:lineTotal;receipt.discount+=discount;receipt.total+=lineTotal;
        receipt.items.push({name:sale.wm_products?.name||sale.description||"Produto",quantity,unitPrice: sale.wm_products?.sale_price ? unitPrice : lineTotal,lineTotal});
      }
      const receivableRows=[...paidRows,...pendingRows];
      for (const receipt of receiptMap.values()) receipt.installmentDates=receivableRows.filter((item:any)=>Number(item.sale_id)===receipt.firstSaleId).map((item:any)=>({number:Number(item.installment_number),dueDate:item.due_date,amount:Number(item.amount),status:item.status})).sort((a:any,b:any)=>a.number-b.number);
      const receipts=Array.from(receiptMap.values()).map(({firstSaleId,...receipt})=>receipt).sort((a:any,b:any)=>new Date(b.soldAt).getTime()-new Date(a.soldAt).getTime());
      const paymentReceipts=[
        ...paidRows.map((item:any)=>({
          id:`sale-payment-${item.id}`,kind:"sale",paymentId:Number(item.id),customerName:item.wm_customers?.name||"Cliente",
          customerPhone:item.wm_customers?.phone||"",amount:Number(item.amount),paidAt:item.paid_at,
          installmentNumber:item.wm_receivables?.installment_number||null,dueDate:item.wm_receivables?.due_date||null,
          paymentMethod:item.payment_method||"outro",remainingAmount:Math.max(0,Number(item.wm_receivables?.amount||0)-Number(item.amount)),label:"Pagamento de venda"
        })),
        ...loanPaymentRows.filter((item:any)=>String(item.paid_at||"")>=startDate).map((item:any)=>{
          const inst=loanInstallmentRows.find((x:any)=>Number(x.id)===Number(item.installment_id));
          const loan=loanRows.find((x:any)=>Number(x.id)===Number(item.loan_id));
          return {
            id:`loan-payment-${item.id}`,kind:"loan",paymentId:Number(item.id),customerName:item.wm_customers?.name||"Cliente",
            customerPhone:item.wm_customers?.phone||"",amount:Number(item.amount),paidAt:item.paid_at,
            installmentNumber:inst?.installment_number||null,dueDate:inst?.due_date||loan?.due_date||null,
            paymentMethod:item.payment_method||"outro",remainingAmount:Math.max(0,Number(inst?.amount||0)-Number(item.amount)),label:"Pagamento de empréstimo"
          };
        })
      ].sort((a:any,b:any)=>new Date(b.paidAt).getTime()-new Date(a.paidAt).getTime());

      const loansPayload = loanRows.map((loan:any)=>{
        const installments = loanInstallmentRows.filter((item:any)=>Number(item.loan_id)===Number(loan.id)).map((item:any)=>{
          const rows=loanPaymentRows.filter((p:any)=>Number(p.installment_id)===Number(item.id));
          const paid=rows.filter((p:any)=>String(p.payment_type||"normal")!=="interest_only").reduce((sum:number,p:any)=>sum+Number(p.amount),0);
          const interestPaid=rows.filter((p:any)=>String(p.payment_type||"normal")==="interest_only").reduce((sum:number,p:any)=>sum+Number(p.amount),0);
          const late=loanLateCharges(loan,item,paid,interestPaid);
          return {id:item.id,number:Number(item.installment_number),dueDate:item.due_date,amount:Number(item.amount),paidAmount:paid,interestPaid,remainingAmount:late.totalDue,principalRemaining:late.principalRemaining,daysLate:late.daysLate,latePenalty:late.latePenalty,lateInterest:late.lateInterest,lateCharges:late.lateCharges,totalDue:late.totalDue,status:late.totalDue<=0?"paid":"pending",paidAt:item.paid_at||null};
        });
        const paidAmount = installments.reduce((sum:number,i:any)=>sum+i.paidAmount,0);
        const remainingAmount = installments.reduce((sum:number,i:any)=>sum+i.remainingAmount,0);
        const derivedStatus = remainingAmount<=0 ? "paid" : loan.status==="cancelled" ? "cancelled" : "active";
        return {id:Number(loan.id),customerId:Number(loan.customer_id),customerName:loan.wm_customers?.name||"Cliente",customerPhone:loan.wm_customers?.phone||"",principal:Number(loan.principal),interestRate:Number(loan.interest_rate),interestAmount:Number(loan.interest_amount),totalAmount:Number(loan.total_amount),startDate:loan.start_date,dueDate:loan.due_date,installments:Number(loan.installments),frequency:loan.frequency,status:derivedStatus,notes:loan.notes||"",graceDays:Number(loan.grace_days||0),latePenaltyRate:Number(loan.late_penalty_rate||0),lateInterestDailyRate:Number(loan.late_interest_daily_rate||0),lateInterestCompound:Boolean(loan.late_interest_compound),lateChargeCapRate:Number(loan.late_charge_cap_rate||0),paidAmount,remainingAmount,installmentsDetail:installments};
      });
      return reply({
        startDate,
        summary:{
          income,expenses,balance:income - expenses - loanOutflow,
          sales:totalSales,outstanding,costOfGoods,
          estimatedProfit:totalSales-costOfGoods-manualExpense,
          loanOutstanding,loanPrincipalActive,loanPaymentsReceived:loanReceipts,loanOutflow
        },
        entries:movements,receipts,paymentReceipts,loans:loansPayload,loanPolicy:loanPolicy.data
      });
    }
    if (action === "update_loan_policy") {
      const graceDays=Math.max(0,Math.min(365,Number(body.graceDays||0)));
      const latePenaltyRate=Number(body.latePenaltyRate||0);
      const lateInterestDailyRate=Number(body.lateInterestDailyRate||0);
      const lateInterestCompound=Boolean(body.lateInterestCompound);
      const lateChargeCapRate=Number(body.lateChargeCapRate ?? 100);
      const reminderDays=Array.isArray(body.reminderDays)?body.reminderDays.map((x:any)=>Number(x)).filter((x:number)=>Number.isFinite(x)&&x>=0&&x<=365):[7,3,1,0];
      if(!Number.isFinite(graceDays)||!Number.isFinite(latePenaltyRate)||!Number.isFinite(lateInterestDailyRate)||!Number.isFinite(lateChargeCapRate)) return reply({error:"Informe uma política de juros válida."},400);
      const {data,error}=await db.rpc("wm_upsert_loan_policy",{p_tenant_id:sessionTenantId,p_grace_days:graceDays,p_late_penalty_rate:latePenaltyRate,p_late_interest_daily_rate:lateInterestDailyRate,p_late_interest_compound:lateInterestCompound,p_late_charge_cap_rate:lateChargeCapRate,p_reminder_days:reminderDays});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.policy_updated","loan_policy",String(sessionTenantId),{graceDays,latePenaltyRate,lateInterestDailyRate,lateInterestCompound,lateChargeCapRate});
      return reply({message:"Política de juros salva.",loanPolicy:data});
    }
    if (action === "create_loan") {
      const customerId=Number(body.customerId);
      const principalRaw=String(body.principal ?? "").trim();
      const principal=Number(principalRaw.includes(",") ? principalRaw.replace(/\./g,"").replace(",",".") : principalRaw);
      const interestRate=Number(body.interestRate||0);
      const installments=Math.max(1,Math.min(120,Number(body.installments||1)));
      const frequency=String(body.frequency||"unico");
      const startDate=String(body.startDate||new Date().toISOString().slice(0,10));
      const firstDueDate=String(body.firstDueDate||startDate);
      if(!Number.isInteger(customerId)||customerId<1||!Number.isFinite(principal)||principal<=0||!Number.isFinite(interestRate)||interestRate<0||!Number.isInteger(installments)||!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!/^\d{4}-\d{2}-\d{2}$/.test(firstDueDate)) return reply({error:"Informe cliente, valor, juros e datas válidos."},400);
      if(frequency==="unico" && installments!==1) return reply({error:"Empréstimo único deve ter 1 parcela."},400);
      const {data,error}=await db.rpc("wm_create_loan",{p_tenant_id:sessionTenantId,p_customer_id:customerId,p_principal:principal,p_interest_rate:interestRate,p_start_date:startDate,p_first_due_date:firstDueDate,p_installments:installments,p_frequency:frequency,p_notes:String(body.notes||"")});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.created","loan",String(data?.loanId||""),{customerId,principal,interestRate,installments});
      return reply({message:"Empréstimo cadastrado e lançado no Caixa.",loan:data},201);
    }
    if (action === "update_loan") {
      const loanId=Number(body.loanId), customerId=Number(body.customerId);
      const rawPrincipal=String(body.principal ?? "").trim();
      const principal=Number(rawPrincipal.includes(",") ? rawPrincipal.replace(/\./g,"").replace(",",".") : rawPrincipal);
      const interestRate=Number(String(body.interestRate ?? "0").replace(",","."));
      const installments=Number(body.installments||1);
      const startDate=String(body.startDate||"");
      const firstDueDate=String(body.firstDueDate||"");
      const frequency=String(body.frequency||"unico");
      if(!Number.isInteger(loanId)||loanId<1||!Number.isInteger(customerId)||customerId<1||!Number.isFinite(principal)||principal<=0||!Number.isFinite(interestRate)||interestRate<0||!Number.isInteger(installments)||!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!/^\d{4}-\d{2}-\d{2}$/.test(firstDueDate)) return reply({error:"Informe cliente, valor, juros e datas válidos."},400);
      if(frequency==="unico" && installments!==1)return reply({error:"Empréstimo único deve ter 1 parcela."},400);
      const {data:loan,error:loanError}=await db.from("wm_loans").select("id,customer_id,status").eq("tenant_id",sessionTenantId).eq("id",loanId).maybeSingle();
      if(loanError)throw loanError;
      if(!loan)return reply({error:"Empréstimo não encontrado."},404);
      if(loan.status==="cancelled")return reply({error:"Este empréstimo está cancelado."},409);
      const {count}=await db.from("wm_loan_payments").select("id",{count:"exact",head:true}).eq("tenant_id",sessionTenantId).eq("loan_id",loanId);
      if((count||0)>0)return reply({error:"Este empréstimo já possui pagamentos e não pode ser alterado estruturalmente."},409);
      const {data,error}=await db.rpc("wm_update_loan",{p_tenant_id:sessionTenantId,p_loan_id:loanId,p_customer_id:customerId,p_principal:principal,p_interest_rate:interestRate,p_start_date:startDate,p_first_due_date:firstDueDate,p_installments:installments,p_frequency:frequency,p_notes:String(body.notes||"")});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.updated","loan",String(loanId),{customerId,principal,interestRate,installments});
      return reply({message:"Empréstimo atualizado com sucesso.",loan:data});
    }
    if (action === "cancel_loan") {
      const loanId=Number(body.loanId);
      const reason=String(body.reason||"").trim();
      if(!Number.isInteger(loanId)||loanId<1)return reply({error:"Empréstimo inválido."},400);
      const {data:loan,error:loanError}=await db.from("wm_loans").select("id,customer_id,status").eq("tenant_id",sessionTenantId).eq("id",loanId).maybeSingle();
      if(loanError)throw loanError;
      if(!loan)return reply({error:"Empréstimo não encontrado."},404);
      const {count}=await db.from("wm_loan_payments").select("id",{count:"exact",head:true}).eq("tenant_id",sessionTenantId).eq("loan_id",loanId);
      if((count||0)>0)return reply({error:"Este empréstimo já possui pagamentos e não pode ser cancelado automaticamente."},409);
      const {data,error}=await db.rpc("wm_cancel_loan",{p_tenant_id:sessionTenantId,p_loan_id:loanId,p_reason:reason});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.cancelled","loan",String(loanId),{reason});
      return reply({message:"Empréstimo cancelado e estorno lançado no Caixa.",loan:data});
    }
    if (action === "record_loan_payment") {
      const installmentId=Number(body.installmentId);
      const customerId=Number(body.customerId);
      const raw=String(body.amount ?? "").trim();
      const amount=Number(raw.includes(",") ? raw.replace(/\./g,"").replace(",",".") : raw);
      if(!Number.isInteger(installmentId)||installmentId<1||!Number.isInteger(customerId)||customerId<1||!Number.isFinite(amount)||amount<=0) return reply({error:"Informe cliente, parcela e valor válidos."},400);
      const {data:target,error:targetError}=await db.from("wm_loan_installments").select("id,loan_id,tenant_id").eq("tenant_id",sessionTenantId).eq("id",installmentId).maybeSingle();
      if(targetError)throw targetError;
      if(!target)return reply({error:"Parcela do empréstimo não encontrada. Atualize a tela."},404);
      const {data:loan,error:loanError}=await db.from("wm_loans").select("id,customer_id").eq("tenant_id",sessionTenantId).eq("id",target.loan_id).maybeSingle();
      if(loanError)throw loanError;
      if(!loan||Number(loan.customer_id)!==customerId)return reply({error:"O cliente desta parcela não corresponde à seleção. Atualize a tela."},409);
      const paidDate=String(body.paidAt||"").trim();
      let paidAt=new Date().toISOString();
      if(paidDate){const parsed=new Date(paidDate);if(Number.isNaN(parsed.getTime()))return reply({error:"Data de pagamento inválida."},400);paidAt=parsed.toISOString();}
      const {data,error}=await db.rpc("wm_record_loan_payment",{p_tenant_id:sessionTenantId,p_installment_id:installmentId,p_amount:amount,p_payment_method:String(body.paymentMethod||"dinheiro"),p_paid_at:paidAt,p_notes:String(body.notes||"")});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.payment_recorded","loan",String(target.loan_id),{installmentId,customerId,amount,paymentMethod:String(body.paymentMethod||"dinheiro")});
      return reply({message:data?.remainingAmount>0?"Pagamento do empréstimo registrado.":"Parcela do empréstimo quitada.",receipt:data});
    }
    if (action === "record_loan_interest_payment") {
      const installmentId=Number(body.installmentId);
      const customerId=Number(body.customerId);
      const raw=String(body.amount ?? "").trim();
      const amount=Number(raw.includes(",") ? raw.replace(/\./g,"").replace(",",".") : raw);
      if(!Number.isInteger(installmentId)||installmentId<1||!Number.isInteger(customerId)||customerId<1||!Number.isFinite(amount)||amount<=0) return reply({error:"Informe cliente, parcela e valor de juros válidos."},400);
      const {data:target,error:targetError}=await db.from("wm_loan_installments").select("id,loan_id,tenant_id").eq("tenant_id",sessionTenantId).eq("id",installmentId).maybeSingle();
      if(targetError)throw targetError;
      if(!target)return reply({error:"Parcela do empréstimo não encontrada. Atualize a tela."},404);
      const {data:loan,error:loanError}=await db.from("wm_loans").select("id,customer_id").eq("tenant_id",sessionTenantId).eq("id",target.loan_id).maybeSingle();
      if(loanError)throw loanError;
      if(!loan||Number(loan.customer_id)!==customerId)return reply({error:"O cliente desta parcela não corresponde à seleção. Atualize a tela."},409);
      const paidDate=String(body.paidAt||"").trim();
      let paidAt=new Date().toISOString();
      if(paidDate){const parsed=new Date(paidDate);if(Number.isNaN(parsed.getTime()))return reply({error:"Data de recebimento inválida."},400);paidAt=parsed.toISOString();}
      const {data,error}=await db.rpc("wm_record_loan_interest_payment",{p_tenant_id:sessionTenantId,p_installment_id:installmentId,p_amount:amount,p_payment_method:String(body.paymentMethod||"dinheiro"),p_paid_at:paidAt,p_notes:String(body.notes||"")});
      if(error)return reply({error:error.message},400);
      await audit(session,"loan.interest_payment_recorded","loan",String(target.loan_id),{installmentId,customerId,amount,paymentMethod:String(body.paymentMethod||"dinheiro")});
      return reply({message:"Juros recebidos. O principal permanece em aberto.",receipt:data});
    }
    if (action === "create_cash_entry") {
      const tenantId = sessionTenantId;
      const kind = String(body.kind||"expense"), description = String(body.description||"").trim(), amount = Number(body.amount);
      if (!["income","expense"].includes(kind)||description.length<2||!Number.isFinite(amount)||amount<=0) return reply({error:"Informe tipo, descrição e valor válidos."},400);
      const { error } = await db.from("wm_cash_entries").insert({tenant_id:tenantId,kind,category:String(body.category||"Outros").slice(0,60),description:description.slice(0,160),amount,payment_method:String(body.paymentMethod||"other").slice(0,30),occurred_at:String(body.occurredAt||new Date().toISOString())});
      if (error) throw error;
      return reply({message:kind==="expense"?"Despesa registrada.":"Entrada registrada."},201);
    }
    if (action === "store_admin") {
      const tenantId = sessionTenantId;
      const { error: expireError } = await db.rpc("wm_expire_store_reservations", { p_tenant_id: tenantId });
      if (expireError) throw expireError;
      const [{ data: settings, error: settingsError }, { data: orders, error: ordersError },{data:tenant,error:tenantError}] = await Promise.all([
        db.from("wm_store_settings").select("*").eq("tenant_id", tenantId).maybeSingle(),
        db.from("wm_store_orders").select("id,public_id,customer_name,phone,delivery_type,address,total,status,payment_method,reservation_expires_at,pix_payload,paid_at,created_at,wm_store_order_items(product_name,unit_price,quantity,line_total)").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(100),
        db.from("wm_tenants").select("slug").eq("id",tenantId).single()
      ]);
      if (settingsError) throw settingsError;
      if (ordersError) throw ordersError;
      if (tenantError) throw tenantError;
      const logoUrl=settings.logo_path?(await db.storage.from("wm-store-assets").createSignedUrl(settings.logo_path,3600)).data?.signedUrl||null:settings.logo_url||null;
      return reply({
        settings: {
          slug:tenant.slug,
          storeName: settings.store_name,
          pixKey: settings.pix_key,
          pixHolderName: settings.pix_holder_name,
          pixCity: settings.pix_city,
          whatsapp: settings.whatsapp,
          storeEnabled: settings.store_enabled,
          logoUrl,
          primaryColor:settings.primary_color,
          accentColor:settings.accent_color,
          slogan:settings.slogan
        },
        orders: (orders || []).map((o: any) => ({
          id: o.id,
          publicId: o.public_id,
          customerName: o.customer_name,
          phone: o.phone,
          deliveryType: o.delivery_type,
          address: o.address,
          total: Number(o.total),
          status: o.status,
          paymentMethod: o.payment_method,
          reservationExpiresAt: o.reservation_expires_at,
          pixPayload: o.pix_payload,
          paidAt: o.paid_at,
          createdAt: o.created_at,
          items: (o.wm_store_order_items || []).map((i: any) => ({ name: i.product_name, unitPrice: Number(i.unit_price), quantity: i.quantity, lineTotal: Number(i.line_total) }))
        }))
      });
    }
    if (action === "update_store_settings") {
      const storeName = String(body.storeName || "WM Vendas").trim();
      const pixKey = String(body.pixKey || "").trim();
      const pixHolderName = String(body.pixHolderName || "Walquiria Maia").trim();
      const pixCity = String(body.pixCity || "SAO PAULO").trim();
      const whatsapp = String(body.whatsapp || "").replace(/\D/g, "");
      const primaryColor=/^#[0-9a-f]{6}$/i.test(String(body.primaryColor||""))?String(body.primaryColor):"#7b2448";
      const accentColor=/^#[0-9a-f]{6}$/i.test(String(body.accentColor||""))?String(body.accentColor):"#d6ad60";
      if (!storeName || !pixHolderName || !pixCity) return reply({ error: "Preencha os dados da loja e do titular do PIX." }, 400);
      const {data:current,error:currentError}=await db.from("wm_store_settings").select("logo_path").eq("tenant_id",sessionTenantId).eq("id",true).maybeSingle();
      if(currentError)throw currentError;
      let logoPath=current?.logo_path as string|null,newLogoPath:string|null=null;
      const logo=String(body.logo||"");
      if(logo){
        const match=logo.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if(!match)return reply({error:"Formato de logomarca inválido. Use JPG, PNG ou WebP."},400);
        const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
        if(bytes.byteLength>1024*1024)return reply({error:"A logomarca deve ter no máximo 1 MB."},400);
        const ext=match[1]==="image/png"?"png":match[1]==="image/webp"?"webp":"jpg";
        newLogoPath=`${sessionTenantId}/logo-${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("wm-store-assets").upload(newLogoPath,bytes,{contentType:match[1],cacheControl:"3600",upsert:false});
        if(uploadError)throw uploadError;logoPath=newLogoPath;
      }else if(body.removeLogo===true){logoPath=null}
      const { error } = await db.from("wm_store_settings").update({
        store_name: storeName,
        pix_key: pixKey,
        pix_holder_name: pixHolderName,
        pix_city: pixCity,
        whatsapp,
        logo_path:logoPath,
        primary_color:primaryColor,
        accent_color:accentColor,
        slogan:String(body.slogan||"Estoque, vendas e cobranças na palma da mão").slice(0,120),
        store_enabled: body.storeEnabled !== false,
        updated_at: new Date().toISOString()
      }).eq("tenant_id", sessionTenantId).eq("id", true);
      if (error){if(newLogoPath)await db.storage.from("wm-store-assets").remove([newLogoPath]);throw error}
      if(current?.logo_path&&current.logo_path!==logoPath)await db.storage.from("wm-store-assets").remove([current.logo_path]);
      await audit(session,"store.brand_updated","store_settings",sessionTenantId,{logoChanged:!!logo||body.removeLogo===true});
      return reply({ message: "Configurações da loja atualizadas." });
    }
    if (action === "update_store_order_status") {
      const id = Number(body.id);
      const status = String(body.status || "");
      if (!Number.isInteger(id) || !["reserved","paid","preparing","completed","cancelled"].includes(status)) return reply({ error: "Pedido ou status inválido." }, 400);
      if (status === "cancelled") {
        const { error: cancelError } = await db.rpc("wm_cancel_store_order", { p_order_id: id });
        if (cancelError) return reply({ error: cancelError.message }, 400);
        return reply({ message: "Pedido cancelado e estoque devolvido." });
      }
      const changes: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
      if (status === "paid") changes.paid_at = new Date().toISOString();
      const { error } = await db.from("wm_store_orders").update(changes).eq("tenant_id", sessionTenantId).eq("id", id);
      if (error) throw error;
      return reply({ message: status === "paid" ? "Pagamento confirmado." : "Pedido atualizado." });
    }
    if (action === "logout") {
      await db.from("wm_sessions").delete().eq("id", session.id);
      return reply({ success: true });
    }
    if (action === "list") {
      const [pr, cr, rr, sr, ar, pm, br, tr] = await Promise.all([
        db.from("wm_products").select("*").eq("tenant_id",sessionTenantId).order("id", { ascending: false }),
        db.from("wm_customers").select("*").eq("tenant_id",sessionTenantId).order("name"),
        db.from("wm_receivables").select("id,amount,due_date,status,installment_number,customer_id,wm_customers(name,phone)").eq("tenant_id",sessionTenantId).eq("status", "pending").order("due_date"),
        db.from("wm_sales").select("customer_id,total,cost_total").eq("tenant_id",sessionTenantId),
        db.from("wm_receivables").select("id,customer_id,amount,due_date,status,paid_at").eq("tenant_id",sessionTenantId),
        db.from("wm_receivable_payments").select("receivable_id,customer_id,amount,paid_at").eq("tenant_id",sessionTenantId),
        db.from("wm_supplier_bills").select("id,supplier_name,description,amount,due_date,barcode_line,status").eq("tenant_id",sessionTenantId).order("due_date"),
        db.from("wm_tenants").select("name,slug,owner_name,subscription_status,subscription_due_at,grace_until,monthly_price").eq("id",sessionTenantId).single()
      ]);
      for (const result of [pr, cr, rr, sr, ar, pm, br, tr]) if (result.error) throw result.error;
      const products = pr.data || [], sales = sr.data || [], payments = pm.data || [], today = new Date().toISOString().slice(0, 10);
      const paidByReceivable = new Map<number,number>();
      for(const p of payments) paidByReceivable.set(Number(p.receivable_id),(paidByReceivable.get(Number(p.receivable_id))||0)+Number(p.amount||0));
      const charges = (rr.data || []).map((r: any) => {
        const paid=Number(paidByReceivable.get(Number(r.id))||0);
        const balance=Math.max(0,Number(r.amount)-paid);
        return { id:r.id, customerId:Number(r.customer_id), amount:balance, originalAmount:Number(r.amount), paidAmount:paid, dueDate:r.due_date, status:r.due_date<today?"overdue":"upcoming", installmentNumber:r.installment_number, customerName:r.wm_customers?.name||"Cliente", phone:r.wm_customers?.phone||"" };
      }).filter((r:any)=>r.amount>0);
      const investment = products.reduce((sum:number,p:any)=>sum+Number(p.cost_price)*p.stock,0);
      const expectedRevenue = products.reduce((sum:number,p:any)=>sum+Number(p.sale_price)*p.stock,0);
      const pending = charges.reduce((sum:number,r:any)=>sum+r.amount,0);
      const todayDate=new Date(`${today}T12:00:00Z`);
      const supplierBills=(br.data||[]).map((b:any)=>{const daysUntilDue=Math.round((new Date(`${b.due_date}T12:00:00Z`).getTime()-todayDate.getTime())/86400000);const status=b.status==="paid"?"paid":daysUntilDue<0?"overdue":daysUntilDue===0?"today":daysUntilDue<=3?"dueSoon":"upcoming";return {id:b.id,supplierName:b.supplier_name,description:b.description,amount:Number(b.amount),dueDate:b.due_date,barcodeLine:b.barcode_line,status,daysUntilDue}});
      const pendingSupplierBills=supplierBills.filter((b:any)=>b.status!=="paid");
      const customerStats = new Map<number,{totalPurchased:number;purchaseCount:number;pendingBalance:number;overdueCount:number;latePayments:number}>();
      const statsFor=(id:number)=>{if(!customerStats.has(id))customerStats.set(id,{totalPurchased:0,purchaseCount:0,pendingBalance:0,overdueCount:0,latePayments:0});return customerStats.get(id)!};
      for(const sale of sales){if(sale.customer_id){const stat=statsFor(sale.customer_id);stat.totalPurchased+=Number(sale.total);stat.purchaseCount+=1}}
      for(const item of ar.data||[]){if(!item.customer_id)continue;const stat=statsFor(item.customer_id);const paid=Number(paidByReceivable.get(Number(item.id))||0);if(item.status==="pending"){const balance=Math.max(0,Number(item.amount)-paid);stat.pendingBalance+=balance;if(balance>0&&item.due_date<today)stat.overdueCount+=1}else if(item.status==="paid"&&item.paid_at&&item.paid_at.slice(0,10)>item.due_date){stat.latePayments+=1}}
      const photoPaths=products.flatMap((p:any)=>[p.photo_path,p.photo_path_secondary]).filter(Boolean);
      const signedByPath=new Map<string,string>();
      if(photoPaths.length){
        const {data:signedPhotos,error:signedError}=await db.storage.from("wm-product-images").createSignedUrls(photoPaths,3600);
        if(!signedError) for(const item of signedPhotos||[]) if(item.path&&item.signedUrl)signedByPath.set(item.path,item.signedUrl);
      }
      return reply({
        account:{tenantId:sessionTenantId,storeName:tr.data?.name||"WM Vendas",slug:tr.data?.slug||"wm-vendas",ownerName:tr.data?.owner_name||"",role:session.role||"owner",hasIndividualLogin:!!session.userId,isPlatformAdmin:platformAdmin,subscription:{status:tr.data?.subscription_status,dueAt:tr.data?.subscription_due_at,graceUntil:tr.data?.grace_until,monthlyPrice:Number(tr.data?.monthly_price||0)},storeUrl:`/loja?loja=${tr.data?.slug||"wm-vendas"}`},
        products:products.map((p:any)=>({id:p.id,barcode:p.barcode,name:p.name,brand:p.brand,costPrice:Number(p.cost_price),salePrice:Number(p.sale_price),stock:p.stock,photoUrl:p.photo_path?signedByPath.get(p.photo_path)||null:p.catalog_image_url||null,photoUrl2:p.photo_path_secondary?signedByPath.get(p.photo_path_secondary)||null:null})),
        customers:(cr.data||[]).map((c:any)=>{const stat=statsFor(c.id);const loyaltyLevel=stat.totalPurchased>=3000?"Diamante":stat.totalPurchased>=1500?"Ouro":stat.totalPurchased>=500?"Prata":stat.totalPurchased>0?"Bronze":"Novo";const paymentStatus=stat.purchaseCount===0?"Novo":stat.overdueCount>0?"Em atraso":stat.latePayments>0?"Atenção":"Em dia";return {id:c.id,name:c.name,phone:c.phone,...stat,loyaltyLevel,paymentStatus}}),
        charges,
        supplierBills,
        dashboard:{investment,expectedRevenue,expectedProfit:expectedRevenue-investment,salesTotal:sales.reduce((s:number,x:any)=>s+Number(x.total),0),received:payments.reduce((s:number,x:any)=>s+Number(x.amount||0),0),pending,overdueCount:charges.filter((c:any)=>c.status==="overdue").length,supplierPendingTotal:pendingSupplierBills.reduce((s:number,b:any)=>s+b.amount,0),supplierDueSoonCount:pendingSupplierBills.filter((b:any)=>["today","dueSoon"].includes(b.status)).length,supplierOverdueCount:pendingSupplierBills.filter((b:any)=>b.status==="overdue").length}
      });
    }
    if (action === "personal_records_list") {
      const query = db.from("wm_personal_records").select("id,finance_scope,entry_type,person_name,person_phone,description,category,amount,paid_amount,occurred_at,due_date,status,payment_method,notes,reminder_at,paid_at,created_at").eq("tenant_id",sessionTenantId).neq("status","canceled").order("due_date",{ascending:true,nullsFirst:false}).order("created_at",{ascending:false}).limit(300);
      if(sessionRole==="seller") query.eq("finance_scope","store");
      const {data,error}=await query;
      if(error)throw error;
      const {data:paymentRows,error:paymentError}=await db.from("wm_personal_record_payments").select("id,record_id,amount,payment_method,paid_at,notes").eq("tenant_id",sessionTenantId).order("paid_at",{ascending:false}).limit(1000);
      if(paymentError)throw paymentError;
      const paymentsByRecord=new Map<number,any[]>();
      for(const payment of paymentRows||[]){const key=Number(payment.record_id);if(!paymentsByRecord.has(key))paymentsByRecord.set(key,[]);paymentsByRecord.get(key)!.push({id:Number(payment.id),amount:Number(payment.amount),paymentMethod:payment.payment_method,paidAt:payment.paid_at,notes:payment.notes});}
      const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Belem"}).format(new Date());
      return reply({records:(data||[]).map((r:any)=>({id:Number(r.id),financeScope:r.finance_scope,entryType:r.entry_type,personName:r.person_name,personPhone:r.person_phone,description:r.description,category:r.category,amount:Number(r.amount),paidAmount:Number(r.paid_amount||0),occurredAt:r.occurred_at,dueDate:r.due_date,status:r.status==="open"&&r.due_date&&r.due_date<today?"overdue":r.status,paymentMethod:r.payment_method,notes:r.notes,reminderAt:r.reminder_at,paidAt:r.paid_at,payments:paymentsByRecord.get(Number(r.id))||[]}))});
    }
    if (action === "create_personal_record") {
      const financeScope=String(body.financeScope||"store"), entryType=String(body.entryType||"expense");
      if(!["store","personal"].includes(financeScope))return reply({error:"Área financeira inválida."},400);
      if(financeScope==="personal"&&!["owner","admin"].includes(sessionRole))return reply({error:"Somente a administração pode acessar os registros pessoais."},403);
      if(!["sale_other_person","loan_given","loan_received","income","expense","payable","receivable"].includes(entryType))return reply({error:"Tipo de registro inválido."},400);
      const description=String(body.description||"").trim(), rawAmount=String(body.amount??"").trim();
      const normalizedAmount=rawAmount.includes(",")?rawAmount.replace(/\./g,"").replace(",","."):rawAmount;
      const amount=Number(normalizedAmount), occurredAt=String(body.occurredAt||new Date().toISOString().slice(0,10)), dueDate=String(body.dueDate||"").trim()||null;
      if(description.length<2||description.length>240||!Number.isFinite(amount)||amount<=0)return reply({error:"Informe uma descrição e um valor válido."},400);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(occurredAt)||(dueDate&&!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)))return reply({error:"Confira as datas informadas."},400);
      let reminderAt:string|null=null;
      const reminderRaw=String(body.reminderAt||"").trim();
      if(reminderRaw){const parsed=new Date(reminderRaw);if(Number.isNaN(parsed.getTime()))return reply({error:"Data do lembrete inválida."},400);reminderAt=parsed.toISOString();}
      const paymentMethod=String(body.paymentMethod||"outro").slice(0,30);
      const {data,error}=await db.rpc("wm_create_personal_record",{
        p_tenant_id:sessionTenantId,p_finance_scope:financeScope,p_entry_type:entryType,
        p_person_name:String(body.personName||"").trim().slice(0,120)||null,
        p_person_phone:String(body.personPhone||"").replace(/[^0-9+]/g,"").slice(0,24)||null,
        p_description:description,p_category:String(body.category||"Outros").trim().slice(0,60)||"Outros",
        p_amount:Number(amount.toFixed(2)),p_occurred_at:occurredAt,p_due_date:dueDate,
        p_reminder_at:reminderAt,p_notes:String(body.notes||"").trim().slice(0,1000)||null,
        p_payment_method:paymentMethod
      });
      if(error)return reply({error:error.message},400);
      const recordId=Number(data?.id);
      await audit(session,"personal_record.created","personal_record",String(recordId),{financeScope,entryType,amount,immediate:!!data?.immediate});
      return reply({message:"Registro salvo com sucesso.",id:recordId,immediate:!!data?.immediate},201);
    }
    if (action === "record_personal_payment") {
      const id=Number(body.id), rawAmount=String(body.amount??"").trim(), normalizedAmount=rawAmount.includes(",")?rawAmount.replace(/\./g,"").replace(",","."):rawAmount, amount=Number(normalizedAmount);
      if(!Number.isInteger(id)||id<1||!Number.isFinite(amount)||amount<=0)return reply({error:"Informe um registro e um valor válidos."},400);
      const {data:current,error:findError}=await db.from("wm_personal_records").select("id,finance_scope,amount,paid_amount,status").eq("tenant_id",sessionTenantId).eq("id",id).maybeSingle();
      if(findError)throw findError;
      if(!current)return reply({error:"Registro não encontrado."},404);
      if(current.finance_scope==="personal"&&!["owner","admin"].includes(sessionRole))return reply({error:"Sem permissão para este registro."},403);
      if(current.status==="canceled"||current.status==="paid")return reply({error:"Este registro já está encerrado."},409);
      const previousPaid=Number(current.paid_amount||0), total=Number(current.amount), balance=Math.max(0,total-previousPaid);
      if(amount>balance+0.001)return reply({error:"O valor informado é maior que o saldo em aberto."},400);
      const paymentMethod=String(body.paymentMethod||"outro").slice(0,30);
      const {data:payment,error:paymentError}=await db.rpc("wm_record_personal_record_payment",{
        p_tenant_id:sessionTenantId,p_record_id:id,p_amount:Number(amount.toFixed(2)),
        p_payment_method:paymentMethod,p_paid_at:new Date().toISOString(),p_notes:String(body.notes||"").slice(0,500)
      });
      if(paymentError)return reply({error:paymentError.message},400);
      await audit(session,"personal_record.payment_recorded","personal_record",String(id),{paymentId:payment?.paymentId,amount,paymentMethod,status:payment?.status});
      return reply({message:payment?.status==="paid"?"Registro quitado.":"Pagamento parcial registrado.",...payment});
    }
    if (action === "create_product") {
      const barcode=String(body.barcode||"").trim(), name=String(body.name||"").trim();
      if(!barcode||!name)return reply({error:"Informe o código e o nome do produto."},400);
      let photoPath:string|null=null, photoPath2:string|null=null;
      const photo=String(body.photo||""), photo2=String(body.photo2||"");
      if(photo){
        const match=photo.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if(!match)return reply({error:"Formato de foto inválido. Use JPG, PNG ou WebP."},400);
        const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
        if(bytes.byteLength>2*1024*1024)return reply({error:"A foto deve ter no máximo 2 MB."},400);
        const ext=match[1]==="image/png"?"png":match[1]==="image/webp"?"webp":"jpg";
        photoPath=`${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("wm-product-images").upload(photoPath,bytes,{contentType:match[1],cacheControl:"3600",upsert:false});
        if(uploadError)throw uploadError;
      }
      if(photo2){
        const match=photo2.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if(!match){if(photoPath)await db.storage.from("wm-product-images").remove([photoPath]);return reply({error:"Formato da segunda foto inválido."},400);}
        const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
        if(bytes.byteLength>2*1024*1024){if(photoPath)await db.storage.from("wm-product-images").remove([photoPath]);return reply({error:"A segunda foto deve ter no máximo 2 MB."},400);}
        const ext=match[1]==="image/png"?"png":match[1]==="image/webp"?"webp":"jpg";
        photoPath2=`${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("wm-product-images").upload(photoPath2,bytes,{contentType:match[1],cacheControl:"3600",upsert:false});
        if(uploadError){if(photoPath)await db.storage.from("wm-product-images").remove([photoPath]);throw uploadError;}
      }
      const { error }=await db.from("wm_products").insert({tenant_id:sessionTenantId,barcode,name,brand:String(body.brand||"Outros"),cost_price:Number(body.costPrice||0),sale_price:Number(body.salePrice||0),stock:Math.max(0,Number(body.stock||0)),photo_path:photoPath,photo_path_secondary:photoPath2,catalog_image_url:String(body.catalogImageUrl||"")||null});
      if(error){
        if(photoPath)await db.storage.from("wm-product-images").remove([photoPath]);
        if(photoPath2)await db.storage.from("wm-product-images").remove([photoPath2]);
        if(error.code==="23505")return reply({error:"Este código já está cadastrado."},409);
        throw error
      }
      await db.from("wm_product_catalog").upsert({barcode,name,brand:String(body.brand||"Outros"),source:"wm_products",verified_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"barcode"});
      return reply({message:"Produto cadastrado com sucesso"});
    }
    if (action === "update_product") {
      const id=Number(body.id), barcode=String(body.barcode||"").trim(), name=String(body.name||"").trim();
      if(!Number.isInteger(id)||id<1||!barcode||!name)return reply({error:"Produto inválido. Confira o código e o nome."},400);
      const {data:current,error:findError}=await db.from("wm_products").select("photo_path,photo_path_secondary").eq("tenant_id",sessionTenantId).eq("id",id).maybeSingle();
      if(findError)throw findError;
      if(!current)return reply({error:"Produto não encontrado."},404);
      const oldPhotoPath=current.photo_path as string|null, oldPhotoPath2=current.photo_path_secondary as string|null;
      let nextPhotoPath=oldPhotoPath, nextPhotoPath2=oldPhotoPath2, uploadedPhotoPath:string|null=null, uploadedPhotoPath2:string|null=null;
      const photo=String(body.photo||""), photo2=String(body.photo2||"");
      if(photo){
        const match=photo.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if(!match)return reply({error:"Formato de foto inválido. Use JPG, PNG ou WebP."},400);
        const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
        if(bytes.byteLength>2*1024*1024)return reply({error:"A foto deve ter no máximo 2 MB."},400);
        const ext=match[1]==="image/png"?"png":match[1]==="image/webp"?"webp":"jpg";
        uploadedPhotoPath=`${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("wm-product-images").upload(uploadedPhotoPath,bytes,{contentType:match[1],cacheControl:"3600",upsert:false});
        if(uploadError)throw uploadError;
        nextPhotoPath=uploadedPhotoPath;
      }else if(body.removePhoto===true){nextPhotoPath=null}
      if(photo2){
        const match=photo2.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if(!match){if(uploadedPhotoPath)await db.storage.from("wm-product-images").remove([uploadedPhotoPath]);return reply({error:"Formato da segunda foto inválido."},400);}
        const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
        if(bytes.byteLength>2*1024*1024){if(uploadedPhotoPath)await db.storage.from("wm-product-images").remove([uploadedPhotoPath]);return reply({error:"A segunda foto deve ter no máximo 2 MB."},400);}
        const ext=match[1]==="image/png"?"png":match[1]==="image/webp"?"webp":"jpg";
        uploadedPhotoPath2=`${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("wm-product-images").upload(uploadedPhotoPath2,bytes,{contentType:match[1],cacheControl:"3600",upsert:false});
        if(uploadError){if(uploadedPhotoPath)await db.storage.from("wm-product-images").remove([uploadedPhotoPath]);throw uploadError;}
        nextPhotoPath2=uploadedPhotoPath2;
      }else if(body.removePhoto2===true){nextPhotoPath2=null}
      const {error}=await db.from("wm_products").update({barcode,name,brand:String(body.brand||"Outros"),cost_price:Number(body.costPrice||0),sale_price:Number(body.salePrice||0),stock:Math.max(0,Number(body.stock||0)),photo_path:nextPhotoPath,photo_path_secondary:nextPhotoPath2,catalog_image_url:String(body.catalogImageUrl||"")||null}).eq("tenant_id",sessionTenantId).eq("id",id);
      if(error){
        if(uploadedPhotoPath)await db.storage.from("wm-product-images").remove([uploadedPhotoPath]);
        if(uploadedPhotoPath2)await db.storage.from("wm-product-images").remove([uploadedPhotoPath2]);
        if(error.code==="23505")return reply({error:"Este código já está cadastrado em outro produto."},409);
        throw error
      }
      if(oldPhotoPath&&oldPhotoPath!==nextPhotoPath)await db.storage.from("wm-product-images").remove([oldPhotoPath]);
      if(oldPhotoPath2&&oldPhotoPath2!==nextPhotoPath2)await db.storage.from("wm-product-images").remove([oldPhotoPath2]);
      await db.from("wm_product_catalog").upsert({barcode,name,brand:String(body.brand||"Outros"),source:"wm_products",verified_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"barcode"});
      return reply({message:"Produto atualizado com sucesso"});
    }
    if (action === "create_customer") {
      const name=String(body.name||"").trim();if(!name)return reply({error:"Informe o nome da cliente."},400);
      const {error}=await db.from("wm_customers").insert({tenant_id:sessionTenantId,name,phone:String(body.phone||"")});if(error)throw error;
      return reply({message:"Cliente cadastrada com sucesso"});
    }
    if (action === "create_express_sale") {
      const tenantId=sessionTenantId;
      if(!Array.isArray(body.items)||body.items.length<1||body.items.length>30)return reply({error:"Adicione produtos ao carrinho."},400);
      const {data,error}=await db.rpc("wm_register_express_sale",{
        p_tenant_id:tenantId,
        p_customer_id:body.customerId?Number(body.customerId):null,
        p_items:body.items,
        p_payment_method:String(body.paymentMethod||"pix"),
        p_installments:Number(body.installments||1),
        p_due_date:String(body.dueDate||new Date(Date.now()+30*86400_000).toISOString().slice(0,10)),
        p_discount:Number(body.discount||0),
        p_operation_id:String(body.operationId||"")
      });
      if(error)return reply({error:error.message},400);
      return reply({message:"Venda concluída com sucesso",receipt:data});
    }
    if (action === "create_manual_sale") {
      const customerId=Number(body.customerId);
      const total=Number(String(body.total||"").replace(",","."));
      const description=String(body.description||"").trim();
      const soldDate=String(body.soldAt||"").trim();
      const paymentMethod=String(body.paymentMethod||"dinheiro");
      const installments=body.installments;
      const operationId=String(body.operationId||"");
      if(!Number.isInteger(customerId)||customerId<1)return reply({error:"Selecione uma cliente válida."},400);
      if(!description||description.length>160)return reply({error:"Informe uma descrição de até 160 caracteres."},400);
      if(!Number.isFinite(total)||total<=0)return reply({error:"Informe um valor total válido."},400);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(soldDate))return reply({error:"Informe a data original da venda."},400);
      if(!["dinheiro","pix","cartao"].includes(paymentMethod))return reply({error:"Forma de pagamento inválida."},400);
      if(!Array.isArray(installments)||installments.length<1||installments.length>12)return reply({error:"Informe de 1 a 12 parcelas."},400);
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId))return reply({error:"Identificador da operação inválido."},400);
      const soldAt=new Date(soldDate+"T12:00:00-03:00").toISOString();
      const normalizedInstallments=installments.map((item:any)=>({
        dueDate:String(item?.dueDate||""),
        amount:Number(String(item?.amount||"").replace(",", ".")),
        paidAt:item?.paidAt?new Date(String(item.paidAt)+"T12:00:00-03:00").toISOString():null
      }));
      if(normalizedInstallments.some((item:any)=>!/^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)||!Number.isFinite(item.amount)||item.amount<=0||(item.paidAt&&!Number.isFinite(Date.parse(item.paidAt)))))return reply({error:"Revise os valores, vencimentos e datas de pagamento das parcelas."},400);
      const {data,error}=await db.rpc("wm_register_manual_sale",{
        p_tenant_id:sessionTenantId,
        p_customer_id:customerId,
        p_description:description,
        p_total:total,
        p_sold_at:soldAt,
        p_payment_method:paymentMethod,
        p_installments:normalizedInstallments,
        p_operation_id:operationId
      });
      if(error)return reply({error:error.message},400);
      await audit(session,"sale.manual_historical_created","sale",String(data?.saleId||""),{
        customerId,description,total,installmentCount:normalizedInstallments.length,
        paidInstallments:normalizedInstallments.filter((item:any)=>item.paidAt).length
      });
      return reply({message:data?.duplicate?"Esta venda já havia sido registrada.":"Venda avulsa registrada com sucesso.",sale:data});
    }
    if (action === "create_sale") return reply({error:"Use a Venda Expressa para registrar com segurança."},410);
    if (action === "mark_paid") {
      const id=Number(body.id);
      const customerId=Number(body.customerId);
      if(!Number.isInteger(customerId)||customerId<1)return reply({error:"Cliente inválido. Atualize a tela e tente novamente."},400);
      const {data:target,error:targetError}=await db.from("wm_receivables").select("id,customer_id,status,amount,due_date,installment_number").eq("tenant_id",sessionTenantId).eq("id",id).maybeSingle();
      if(targetError)throw targetError;
      if(!target)return reply({error:"A parcela selecionada não foi encontrada. Atualize a tela."},404);
      if(Number(target.customer_id)!==customerId)return reply({error:"A cliente desta parcela mudou ou não corresponde à seleção. Atualize a tela antes de registrar o pagamento."},409);
      if(target.status==="paid")return reply({error:"Esta parcela já está quitada. Atualize a tela antes de registrar outro pagamento."},409);
      const rawAmount=String(body.amount ?? "").trim();
      const normalizedAmount=rawAmount.includes(",")
        ? rawAmount.replace(/\./g, "").replace(",", ".")
        : rawAmount;
      const amount=Number(normalizedAmount);
      if(!Number.isInteger(id)||id<1||!Number.isFinite(amount)||amount<=0)return reply({error:"Informe uma parcela e um valor de pagamento válidos."},400);
      const paidDate=String(body.paidAt||"").trim();
      let paidAt=new Date().toISOString();
      if(paidDate){
        const parsed=new Date(paidDate);
        if(Number.isNaN(parsed.getTime()))return reply({error:"Data de pagamento inválida."},400);
        paidAt=parsed.toISOString();
      }
      const {data,error}=await db.rpc("wm_record_receivable_payment",{
        p_tenant_id:sessionTenantId,
        p_receivable_id:id,
        p_amount:amount,
        p_payment_method:String(body.paymentMethod||"dinheiro"),
        p_paid_at:paidAt,
        p_notes:String(body.notes||"")
      });
      if(error)return reply({error:error.message},400);
      await audit(session,"receivable.payment_recorded","receivable",String(id),{
        paymentId:data?.paymentId,
        amount:Number(data?.paidAmount||amount),
        paymentMethod:String(body.paymentMethod||"dinheiro")
      });
      return reply({message:data?.status==="paid"?"Parcela quitada e recebimento registrado.":"Pagamento registrado. Ainda existe saldo nesta parcela.",receipt:data});
    }
    if (action === "customer_history") {
      const customerId=Number(body.customerId);
      if(!Number.isInteger(customerId)||customerId<1)return reply({error:"Cliente inválido."},400);
      const [{data:customer,error:customerError},{data:receivables,error:receivableError},{data:sales,error:salesError},{data:payments,error:paymentsError},{data:loans,error:loansError},{data:loanInstallments,error:loanInstallmentsError},{data:loanPayments,error:loanPaymentsError}]=await Promise.all([
        db.from("wm_customers").select("id,name,phone").eq("tenant_id",sessionTenantId).eq("id",customerId).maybeSingle(),
        db.from("wm_receivables").select("id,sale_id,installment_number,amount,due_date,status,paid_at").eq("tenant_id",sessionTenantId).eq("customer_id",customerId).order("due_date",{ascending:false}),
        db.from("wm_sales").select("id,total,discount,sold_at,payment_method,installments,receipt_code,description").eq("tenant_id",sessionTenantId).eq("customer_id",customerId).order("sold_at",{ascending:false}),
        db.from("wm_receivable_payments").select("id,receivable_id,customer_id,amount,paid_at,payment_method,notes,entry_type,created_at").eq("tenant_id",sessionTenantId).eq("customer_id",customerId).order("paid_at",{ascending:false}),
        db.from("wm_loans").select("id,principal,interest_rate,interest_amount,total_amount,start_date,due_date,installments,frequency,status,notes").eq("tenant_id",sessionTenantId).eq("customer_id",customerId).order("created_at",{ascending:false}),
        db.from("wm_loan_installments").select("id,loan_id,installment_number,due_date,amount,status,paid_at").eq("tenant_id",sessionTenantId).order("due_date"),
        db.from("wm_loan_payments").select("id,loan_id,installment_id,customer_id,amount,paid_at,payment_method,notes").eq("tenant_id",sessionTenantId).eq("customer_id",customerId).order("paid_at",{ascending:false})
      ]);
      for(const result of [customerError,receivableError,salesError,paymentsError,loansError,loanInstallmentsError,loanPaymentsError])if(result)throw result;
      if(!customer)return reply({error:"Cliente não encontrado."},404);
      const paymentRows=payments||[];
      const paidByReceivable=new Map<number,number>();
      for(const payment of paymentRows)paidByReceivable.set(Number(payment.receivable_id),(paidByReceivable.get(Number(payment.receivable_id))||0)+Number(payment.amount||0));
      const saleTotals=new Map<number,number>();
      for(const sale of sales||[])saleTotals.set(Number(sale.id),(saleTotals.get(Number(sale.id))||0)+Number(sale.total||0));
      const installments=(receivables||[]).map((r:any)=>{
        const paid=Number(paidByReceivable.get(Number(r.id))||0);
        return {
          id:r.id,
          saleId:r.sale_id,
          installmentNumber:r.installment_number,
          amount:Number(r.amount),
          paidAmount:paid,
          remainingAmount:Math.max(0,Number(r.amount)-paid),
          dueDate:r.due_date,
          status:r.status==="paid"||paid>=Number(r.amount)-0.005?"paid":"pending",
          paidAt:r.paid_at
        };
      });
      const historyPayments=paymentRows.map((p:any)=>{
        const r=(receivables||[]).find((item:any)=>Number(item.id)===Number(p.receivable_id));
        const paidTotal=Number(paidByReceivable.get(Number(p.receivable_id))||0);
        return {
          paymentId:p.id,
          receivableId:p.receivable_id,
          saleId:r?.sale_id||null,
          installmentNumber:r?.installment_number||null,
          installmentAmount:Number(r?.amount||0),
          paidAmount:Number(p.amount||0),
          paidTotal,
          remainingAmount:Math.max(0,Number(r?.amount||0)-paidTotal),
          dueDate:r?.due_date||"",
          paidAt:p.paid_at,
          paymentMethod:p.payment_method||"dinheiro",
          notes:p.notes||"",
          entryType:p.entry_type||"manual"
        };
      });
      const purchaseRows=(sales||[]).reduce((items:any[],sale:any)=>{
        const existing=items.find((item:any)=>item.saleId===Number(sale.id));
        if(existing){existing.total+=Number(sale.total||0);return items;}
        items.push({
          saleId:Number(sale.id),
          total:Number(saleTotals.get(Number(sale.id))||0),
          soldAt:sale.sold_at,
          paymentMethod:sale.payment_method,
          installments:sale.installments,
          receiptCode:sale.receipt_code,
          description:sale.description||""
        });
        return items;
      },[]);
      const totalPurchased=(sales||[]).reduce((sum:number,sale:any)=>sum+Number(sale.total||0),0);
      const totalPaid=historyPayments.reduce((sum:number,p:any)=>sum+Number(p.paidAmount||0),0);
      const openBalance=installments.reduce((sum:number,item:any)=>sum+Number(item.remainingAmount||0),0);
      const loanPaymentRows=(loanPayments||[]).map((p:any)=>({
        paymentId:Number(p.id),loanId:Number(p.loan_id),installmentId:Number(p.installment_id),
        paidAmount:Number(p.amount),paidAt:p.paid_at,paymentMethod:p.payment_method||"dinheiro",paymentType:p.payment_type||"normal",notes:p.notes||""
      }));
      const loanHistory=(loans||[]).map((loan:any)=>{
        const details=(loanInstallments||[]).filter((i:any)=>Number(i.loan_id)===Number(loan.id)).map((i:any)=>{
          const rows=loanPaymentRows.filter((p:any)=>p.installmentId===Number(i.id));
          const paid=rows.filter((p:any)=>p.paymentType!=="interest_only").reduce((sum:number,p:any)=>sum+p.paidAmount,0);
          const interestPaid=rows.filter((p:any)=>p.paymentType==="interest_only").reduce((sum:number,p:any)=>sum+p.paidAmount,0);
          const late=loanLateCharges(loan,i,paid,interestPaid);
          return {id:Number(i.id),number:Number(i.installment_number),dueDate:i.due_date,amount:Number(i.amount),paidAmount:paid,interestPaid,remainingAmount:late.totalDue,principalRemaining:late.principalRemaining,daysLate:late.daysLate,latePenalty:late.latePenalty,lateInterest:late.lateInterest,lateCharges:late.lateCharges,totalDue:late.totalDue,status:late.totalDue<=0?"paid":"pending",paidAt:i.paid_at||null};
        });
        return {id:Number(loan.id),principal:Number(loan.principal),interestRate:Number(loan.interest_rate),interestAmount:Number(loan.interest_amount),totalAmount:Number(loan.total_amount),startDate:loan.start_date,dueDate:loan.due_date,installments:Number(loan.installments),frequency:loan.frequency,status:loan.status,notes:loan.notes||"",graceDays:Number(loan.grace_days||0),latePenaltyRate:Number(loan.late_penalty_rate||0),lateInterestDailyRate:Number(loan.late_interest_daily_rate||0),lateInterestCompound:Boolean(loan.late_interest_compound),lateChargeCapRate:Number(loan.late_charge_cap_rate||0),paidAmount:details.reduce((sum:number,i:any)=>sum+i.paidAmount,0),remainingAmount:details.reduce((sum:number,i:any)=>sum+i.remainingAmount,0),installmentsDetail:details};
      });
      const loanPaidTotal=loanPaymentRows.reduce((sum:number,p:any)=>sum+p.paidAmount,0);
      const loanOpenTotal=loanHistory.reduce((sum:number,l:any)=>sum+l.remainingAmount,0);
      return reply({
        customer:{id:customer.id,name:customer.name,phone:customer.phone||""},
        summary:{totalPurchased,totalPaid,openBalance,purchasesCount:purchaseRows.length,pendingInstallments:installments.filter((i:any)=>i.remainingAmount>0).length,loanPaidTotal,loanOpenTotal,loanTotalBorrowed:loanHistory.reduce((sum:number,l:any)=>sum+l.principal,0)},
        purchases:purchaseRows,
        installments,
        payments:historyPayments,
        loans:loanHistory,
        loanPayments:loanPaymentRows,
        loanPolicy:(await db.rpc("wm_get_loan_policy",{p_tenant_id:sessionTenantId})).data
      });
    }
    if (action === "create_supplier_bill") {
      const supplierName=String(body.supplierName||"").trim(),dueDate=String(body.dueDate||""),amount=Number(body.amount);
      if(!supplierName||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!Number.isFinite(amount)||amount<=0)return reply({error:"Informe fornecedor, valor e vencimento válidos."},400);
      const {error}=await db.from("wm_supplier_bills").insert({tenant_id:sessionTenantId,supplier_name:supplierName,description:String(body.description||"").trim(),amount,due_date:dueDate,barcode_line:String(body.barcodeLine||"").replace(/\s/g,"")});if(error)throw error;
      return reply({message:"Boleto cadastrado. O aviso aparecerá 3 dias antes."});
    }
    if (action === "mark_supplier_bill_paid") {
      const id=Number(body.id);if(!Number.isInteger(id)||id<1)return reply({error:"Boleto inválido."},400);
      const {error}=await db.from("wm_supplier_bills").update({status:"paid",paid_at:new Date().toISOString()}).eq("tenant_id",sessionTenantId).eq("id",id);if(error)throw error;
      return reply({message:"Boleto marcado como pago."});
    }
    return reply({ error: "Ação inválida." }, 400);
  } catch (error) {
    console.error(error);
    return reply({ error: "Não foi possível concluir. Tente novamente." }, 500);
  }
});