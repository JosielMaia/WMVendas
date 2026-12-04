"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CalendarClock, Check, ChevronDown, CircleDollarSign, ClipboardList, MessageCircle, Mic, Plus, RefreshCw, Wallet } from "lucide-react";

type RecordItem = {
  id: number;
  financeScope: "store" | "personal";
  entryType: string;
  personName: string | null;
  personPhone: string | null;
  description: string;
  category: string;
  amount: number;
  paidAmount: number;
  occurredAt: string;
  dueDate: string | null;
  status: "open" | "partial" | "paid" | "overdue" | "canceled";
  paymentMethod: string | null;
  notes: string | null;
  reminderAt: string | null;
  paidAt: string | null;
  payments: Array<{ id:number; amount:number; paymentMethod:string; paidAt:string; notes:string | null; installmentId?: number | null }>;
  installments?: Array<{ id:number; installmentNumber:number; amount:number; paidAmount:number; dueDate:string; status:"open"|"partial"|"paid" }>;
};

const money = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
const today = () => new Date().toLocaleDateString("en-CA");
const typeLabels: Record<string, string> = {
  sale_other_person: "Compra para outra pessoa",
  loan_given: "Dinheiro emprestado",
  loan_received: "Empréstimo recebido",
  income: "Entrada",
  expense: "Despesa",
  payable: "Conta a pagar",
  receivable: "Valor a receber",
};
const dateLabel = (value?: string | null) => value ? new Date(value + (value.length === 10 ? "T12:00:00" : "")).toLocaleDateString("pt-BR") : "Sem data";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function OrganizerView({ api, notify, customers = [] }: { api: (action: string, payload?: Record<string, unknown>) => Promise<any>; notify: (message: string) => void; customers?: Array<{ id: number; name: string; phone: string }> }) {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [scope, setScope] = useState<"store" | "personal">("store");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("open");
  const [listMode, setListMode] = useState<"records" | "clients">("records");
  const [payingId, setPayingId] = useState<number | null>(null);
  const [payingInstallmentId, setPayingInstallmentId] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [description, setDescription] = useState("");
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const result = await api("personal_records_list");
      setRecords(Array.isArray(result.records) ? result.records : []);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não foi possível carregar os registros.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); return () => recognitionRef.current?.stop(); }, []);

  function startVoiceCapture() {
    const speechWindow = window as typeof window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify("O reconhecimento de voz não está disponível neste navegador. Você ainda pode digitar normalmente.");
      return;
    }
    try {
      recognitionRef.current?.stop();
      const recognition = new SpeechRecognition();
      recognition.lang = "pt-BR";
      recognition.interimResults = false;
      recognition.onresult = event => {
        const transcript = Array.from(event.results).map(result => result[0]?.transcript || "").join(" ").trim();
        if (transcript) setVoiceText(transcript);
      };
      recognition.onerror = () => notify("Não consegui entender o áudio. Tente novamente ou digite o registro.");
      recognition.onend = () => setVoiceListening(false);
      recognitionRef.current = recognition;
      setVoiceListening(true);
      recognition.start();
    } catch {
      setVoiceListening(false);
      notify("Não foi possível iniciar o microfone. Confira a permissão do navegador.");
    }
  }

  const visible = useMemo(() => records
    .filter(item => item.financeScope === scope)
    .filter(item => filter === "all" || (filter === "open" ? ["open", "partial", "overdue"].includes(item.status) : filter === "today" ? (item.dueDate === today() || (item.reminderAt && new Date(item.reminderAt).toLocaleDateString("en-CA") === today())) && item.status !== "paid" && item.status !== "canceled" : item.status === filter))
    .sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31")), [records, scope, filter]);

  const clientDebts = useMemo(() => {
    const grouped = new Map<string, { name: string; phone: string | null; records: RecordItem[]; balance: number; overdueCount: number }>();
    records.filter(item => item.financeScope === scope && ["sale_other_person", "receivable", "loan_given"].includes(item.entryType) && item.status !== "paid" && item.status !== "canceled" && Math.max(0, item.amount - item.paidAmount) > 0)
      .forEach(item => {
        const name = item.personName?.trim() || "Cliente sem identificação";
        const key = name.toLocaleLowerCase("pt-BR");
        const current = grouped.get(key) || { name, phone: item.personPhone, records: [], balance: 0, overdueCount: 0 };
        current.records.push(item);
        current.balance += Math.max(0, item.amount - item.paidAmount);
        if (item.installments?.length) current.overdueCount += item.installments.filter(part => part.status !== "paid" && part.dueDate < today()).length;
        else if (item.dueDate && item.dueDate < today()) current.overdueCount += 1;
        grouped.set(key, current);
      });
    return [...grouped.values()].sort((a,b) => b.balance-a.balance);
  }, [records, scope]);

  const active = records.filter(item => item.financeScope === scope && ["open", "partial", "overdue"].includes(item.status));
  const outstanding = active.reduce((sum, item) => sum + Math.max(0, item.amount - item.paidAmount), 0);
  const dueToday = active.filter(item => item.dueDate === today() || (item.reminderAt && new Date(item.reminderAt).toLocaleDateString("en-CA") === today())).length;
  const overdue = active.filter(item => item.dueDate && item.dueDate < today()).length;

  async function createRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const amountRaw = String(form.get("amount") || "").trim();
    const amount = Number(amountRaw.includes(",") ? amountRaw.replace(/\./g, "").replace(",", ".") : amountRaw);
    const entryType = String(form.get("entryType") || "expense");
    const installmentCount = Number(form.get("installmentCount") || 1);
    const installmentInterval = Number(form.get("installmentInterval") || 30);
    if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 60) {
      notify("Escolha uma quantidade válida de parcelas.");
      return;
    }
    if (installmentCount > 1 && ["income","expense"].includes(entryType)) {
      notify("Entradas e despesas imediatas não podem ser parceladas.");
      return;
    }
    if (installmentCount > 1 && !String(form.get("dueDate") || "")) {
      notify("Informe o vencimento da primeira parcela.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Informe um valor maior que zero.");
      return;
    }
    setSaving(true);
    try {
      await api("create_personal_record", {
        financeScope: scope,
        entryType,
        personName: String(form.get("personName") || ""),
        personPhone: String(form.get("personPhone") || ""),
        description: String(form.get("description") || ""),
        category: String(form.get("category") || "Outros"),
        paymentMethod: String(form.get("paymentMethod") || "outro"),
        amount,
        installmentCount,
        installmentInterval,
        occurredAt: String(form.get("occurredAt") || today()),
        dueDate: String(form.get("dueDate") || ""),
        reminderAt: String(form.get("reminderAt") || ""),
        notes: String(form.get("notes") || ""),
      });
      formElement.reset();
      setDescription("");
      setPersonName("");
      setPersonPhone("");
      setVoiceText("");
      setShowForm(false);
      setFilter(["income","expense"].includes(entryType) ? "paid" : "open");
      notify("Registro salvo. Ele já aparece na sua organização.");
      await refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não foi possível salvar o registro.");
    } finally {
      setSaving(false);
    }
  }

  async function registerPayment(item: RecordItem, installmentId?: number) {
    const raw = paymentAmount.trim();
    const amount = Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw);
    const selectedInstallment = installmentId ? item.installments?.find(part => part.id === installmentId) : undefined;
    const balance = selectedInstallment ? Math.max(0, selectedInstallment.amount - selectedInstallment.paidAmount) : Math.max(0, item.amount - item.paidAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance + 0.001) {
      notify("Confira o valor. Ele não pode ser maior que o saldo em aberto.");
      return;
    }
    setSaving(true);
    try {
      if (installmentId) await api("record_personal_installment_payment", { id: item.id, installmentId, amount, paymentMethod });
      else await api("record_personal_payment", { id: item.id, amount, paymentMethod });
      setPayingId(null);
      setPayingInstallmentId(null);
      setPaymentAmount("");
      notify("Pagamento registrado e saldo atualizado.");
      await refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não foi possível registrar o pagamento.");
    } finally {
      setSaving(false);
    }
  }

  function reminderLink(item: RecordItem) {
    if (!["sale_other_person", "loan_given", "receivable"].includes(item.entryType)) return "";
    const phone = (item.personPhone || "").replace(/\D/g, "");
    if (!phone) return "";
    const balance = Math.max(0, item.amount - item.paidAmount);
    const message = `Olá, ${item.personName || ""}! Passando para lembrar sobre ${item.description}, no valor pendente de ${money(balance)}. Vencimento: ${dateLabel(item.dueDate)}. Obrigada!`;
    return `https://wa.me/${phone.startsWith("55") ? phone : "55" + phone}?text=${encodeURIComponent(message)}`;
  }

  return (
    <section className="organizer-view">
      <header className="organizer-heading">
        <div><span>ORGANIZAÇÃO DO DIA A DIA</span><h1>Meu Dia</h1><p>Um só lugar para lembrar, registrar e acompanhar o que entra e o que sai.</p></div>
        <button className="organizer-refresh" onClick={() => void refresh()} disabled={loading}><RefreshCw/> Atualizar</button>
      </header>

      <div className="organizer-scope" role="tablist" aria-label="Área financeira">
        <button className={scope === "store" ? "active" : ""} onClick={() => { setScope("store"); setFilter("open"); }}><Wallet/> Loja</button>
        <button className={scope === "personal" ? "active" : ""} onClick={() => { setScope("personal"); setFilter("open"); }}><CircleDollarSign/> Pessoal e família</button>
      </div>

      <div className="organizer-stats">
        <article><span><ClipboardList/></span><small>Em aberto</small><strong>{money(outstanding)}</strong></article>
        <article><span><CalendarClock/></span><small>Vencem hoje</small><strong>{dueToday}</strong></article>
        <article><span><Bell/></span><small>Em atraso</small><strong>{overdue}</strong></article>
      </div>

      <section className="organizer-capture">
        <div><b>Registrar agora</b><p>Não deixe para anotar depois. Registre em poucos segundos.</p></div>
        <button onClick={() => setShowForm(value => !value)}><Plus/> {showForm ? "Fechar" : "Novo registro"} <ChevronDown className={showForm ? "turned" : ""}/></button>
      </section>

      {showForm && <form className="organizer-form" onSubmit={createRecord}>
        <div className="organizer-form-title"><b>Novo registro</b><small>{scope === "store" ? "Movimentação da loja" : "Movimentação pessoal ou familiar"}</small></div>
        <label>O que deseja registrar?
          <select name="entryType" defaultValue={scope === "store" ? "sale_other_person" : "expense"}>
            <option value="sale_other_person">Compra para outra pessoa (a receber)</option>
            <option value="loan_given">Dinheiro que emprestei</option>
            <option value="loan_received">Dinheiro que peguei emprestado</option>
            <option value="receivable">Outro valor a receber</option>
            <option value="payable">Conta a pagar</option>
            <option value="income">Entrada de dinheiro</option>
            <option value="expense">Despesa / compra</option>
          </select>
        </label>
        <div className="organizer-voice-capture">
          <div><b>Prefere falar?</b><p>Conte o que aconteceu. O texto será apenas um rascunho para você conferir antes de salvar.</p></div>
          <button type="button" onClick={voiceListening ? () => recognitionRef.current?.stop() : startVoiceCapture} disabled={saving}>
            <Mic/> {voiceListening ? "Parar gravação" : "Falar registro"}
          </button>
          {voiceText && <div className="organizer-voice-result"><span>{voiceText}</span><div>
            <button type="button" onClick={() => { setDescription(voiceText); notify("Texto colocado na descrição. Confira os dados antes de salvar."); }}>Usar na descrição</button>
            <button type="button" className="quiet" onClick={() => setVoiceText("")}>Limpar</button>
          </div></div>}
        </div>
        <div className="organizer-form-grid">
          <label>Nome da pessoa (opcional)<input name="personName" list="organizer-customer-options" value={personName} onChange={event => { const value = event.target.value; setPersonName(value); const match = customers.find(customer => customer.name.trim().toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR")); if (match) setPersonPhone(match.phone || ""); }} placeholder="Digite para buscar um cliente..." autoComplete="off" /><datalist id="organizer-customer-options">{customers.map(customer => <option key={customer.id} value={customer.name}>{customer.phone}</option>)}</datalist></label>
          <label>WhatsApp (opcional)<input name="personPhone" value={personPhone} onChange={event => setPersonPhone(event.target.value)} inputMode="tel" placeholder="(91) 99999-9999" /></label>
          <label className="wide">Descrição<input name="description" value={description} onChange={event => setDescription(event.target.value)} required minLength={2} placeholder="Ex.: comprei um perfume para Maria" /></label>
          <label>Valor total<input name="amount" required inputMode="decimal" placeholder="0,00" /></label>
          <label>Categoria<input name="category" defaultValue={scope === "store" ? "Outros" : "Casa"} /></label>
          <label>Forma de pagamento/recebimento<select name="paymentMethod" defaultValue="pix"><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
          <label>Data do registro<input name="occurredAt" type="date" defaultValue={today()} /></label>
          <label>Quantidade de parcelas<select name="installmentCount" defaultValue="1">{Array.from({length:24},(_,i)=><option key={i+1} value={i+1}>{i+1} {i===0?"parcela":"parcelas"}</option>)}</select></label>
          <label>Intervalo entre parcelas<select name="installmentInterval" defaultValue="30"><option value="15">A cada 15 dias</option><option value="30">A cada 30 dias</option></select></label>
          <label>Vencimento da primeira parcela<input name="dueDate" type="date" /></label>
          <label className="wide">Lembrete (opcional)<input name="reminderAt" type="datetime-local" /></label>
          <label className="wide">Observações<textarea name="notes" rows={2} placeholder="Detalhes para não esquecer..." /></label>
        </div>
        <footer><button type="button" className="secondary" onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar registro"}</button></footer>
      </form>}

      <div className="organizer-list-heading"><div><h2>{listMode === "clients" ? "Débitos de clientes" : "Registros e lembretes"}</h2><p>{listMode === "clients" ? "Pendências agrupadas por cliente, mantendo cada compra ou dívida separada." : "Compras para terceiros, empréstimos, contas e recebimentos."}</p></div>
        <div className="organizer-list-tools">
          <div className="organizer-view-switch">
            <button className={listMode === "records" ? "active" : ""} onClick={() => setListMode("records")}>Registros</button>
            <button className={listMode === "clients" ? "active" : ""} onClick={() => setListMode("clients")}>Débitos de clientes ({clientDebts.length})</button>
          </div>
          {listMode === "records" && <div className="organizer-filters">
            <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>Em aberto</button>
            <button className={filter === "today" ? "active" : ""} onClick={() => setFilter("today")}>Hoje</button>
            <button className={filter === "paid" ? "active" : ""} onClick={() => setFilter("paid")}>Pagos</button>
            <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>Todos</button>
          </div>}
        </div>
      </div>

      {!loading && listMode === "clients" ? (clientDebts.length === 0 ? <div className="organizer-empty"><ClipboardList/><b>Nenhum débito de cliente em aberto</b><span>Quando houver compras, empréstimos ou valores a receber, eles aparecerão agrupados aqui.</span></div> :
        <div className="organizer-client-groups">{clientDebts.map(client => <article className="organizer-client-card" key={client.name.toLocaleLowerCase("pt-BR")}>
          <header><div><b>{client.name}</b><small>{client.records.length} {client.records.length === 1 ? "débito" : "débitos"} individuais{client.overdueCount ? ` · ${client.overdueCount} parcela(s) vencida(s)` : ""}</small></div><strong>{money(client.balance)}</strong></header>
          {client.records.map(item => {
            const balance = Math.max(0,item.amount-item.paidAmount);
            const link = reminderLink(item);
            return <div className="organizer-client-debt" key={item.id}>
              <div className="organizer-client-debt-title"><b>{item.description}</b><span>Total {money(item.amount)} · Pago {money(item.paidAmount)} · Saldo {money(balance)}</span></div>
              {item.installments?.length ? <div className="organizer-client-installments">{item.installments.map(part => {
                const partBalance = Math.max(0,part.amount-part.paidAmount);
                const selected = payingId === item.id && payingInstallmentId === part.id;
                return <div className="organizer-client-installment" key={part.id}>
                  <div><b>{part.installmentNumber}ª parcela · {money(part.amount)}</b><small>{part.status === "paid" ? "Quitada" : part.status === "partial" ? "Parcial" : "Em aberto"} · Vence {dateLabel(part.dueDate)}{part.paidAmount ? ` · Recebido ${money(part.paidAmount)}` : ""}</small></div>
                  {partBalance > 0 && <button type="button" onClick={() => { setPayingId(selected ? null : item.id); setPayingInstallmentId(selected ? null : part.id); setPaymentAmount(partBalance.toFixed(2).replace(".",",")); }}> <Check/> {selected ? "Fechar" : "Registrar recebimento"}</button>}
                  {selected && <div className="organizer-payment organizer-client-payment">
                    <label>Valor recebido<input value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} inputMode="decimal"/></label>
                    <label>Forma<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
                    <button disabled={saving} onClick={() => void registerPayment(item,part.id)}>{saving ? "Salvando..." : "Confirmar recebimento"}</button>
                  </div>}
                </div>;
              })}</div> : <div className="organizer-client-installment">
                <div><b>Saldo a receber: {money(balance)}</b><small>{item.dueDate ? `Vencimento ${dateLabel(item.dueDate)}` : "Sem vencimento definido"}</small></div>
                <button type="button" onClick={() => { const selected=payingId===item.id; setPayingId(selected?null:item.id); setPayingInstallmentId(null); setPaymentAmount(balance.toFixed(2).replace(".",",")); }}><Check/> {payingId===item.id ? "Fechar" : "Registrar recebimento"}</button>
                {payingId===item.id && <div className="organizer-payment organizer-client-payment">
                  <label>Valor recebido<input value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} inputMode="decimal"/></label>
                  <label>Forma<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
                  <button disabled={saving} onClick={() => void registerPayment(item)}>{saving ? "Salvando..." : "Confirmar recebimento"}</button>
                </div>}
              </div>}
              {link && <a className="organizer-client-whatsapp" href={link} target="_blank" rel="noreferrer"><MessageCircle/> Lembrar pelo WhatsApp</a>}
            </div>;
          })}
        </article>)}</div>) : null}

      {listMode === "records" && (loading ? <div className="organizer-empty">Carregando seus registros...</div> : visible.length === 0 ? <div className="organizer-empty"><ClipboardList/><b>Nenhum registro nesta lista</b><span>Use “Novo registro” para anotar uma compra, empréstimo ou conta.</span></div> :
        <div className="organizer-records">{visible.map(item => {
          const balance = Math.max(0, item.amount - item.paidAmount);
          const link = reminderLink(item);
          const status = item.status === "overdue" || (item.dueDate && item.dueDate < today() && balance > 0) ? "Em atraso" : item.status === "paid" ? "Quitado" : item.status === "partial" ? "Parcial" : "Em aberto";
          return <article className="organizer-record" key={item.id}>
            <div className="organizer-record-icon"><ClipboardList/></div>
            <div className="organizer-record-main">
              <div className="organizer-record-title"><b>{item.description}</b><span className={status === "Em atraso" ? "late" : status === "Quitado" ? "done" : "pending"}>{status}</span></div>
              <small>{typeLabels[item.entryType] || "Registro"}{item.personName ? ` · ${item.personName}` : ""}</small>
              <p>{item.category} · Registrado em {dateLabel(item.occurredAt)}{item.dueDate ? ` · Vencimento ${dateLabel(item.dueDate)}` : ""}{item.reminderAt ? ` · Lembrete ${new Date(item.reminderAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}` : ""}</p>
              {item.notes && <p className="organizer-notes">{item.notes}</p>}
              {item.installments && item.installments.length > 0 && <div className="organizer-payment-history">
                <b>Parcelas</b>
                {item.installments.map(part => {
                  const partBalance = Math.max(0, part.amount - part.paidAmount);
                  const partStatus = part.status === "paid" ? "Quitada" : part.status === "partial" ? "Parcial" : "Em aberto";
                  return <span key={part.id}>
                    Parcela {part.installmentNumber}/{item.installments!.length} · {money(part.amount)} · {partStatus} · Vence {dateLabel(part.dueDate)}
                    {part.paidAmount > 0 ? ` · Pago ${money(part.paidAmount)}` : ""}
                    {partBalance > 0 && <button type="button" className="organizer-installment-pay" onClick={() => { const selected=payingId===item.id && payingInstallmentId===part.id; setPayingId(selected?null:item.id); setPayingInstallmentId(selected?null:part.id); setPaymentAmount(partBalance.toFixed(2).replace(".", ",")); }}><Check/> {payingId===item.id && payingInstallmentId===part.id ? "Fechar pagamento" : "Registrar pagamento"}</button>}
                  </span>;
                })}
              </div>}
              {item.payments?.length > 0 && <div className="organizer-payment-history"><b>Histórico de pagamentos</b>{item.payments.map(payment => <span key={payment.id}>{money(payment.amount)} · {payment.paymentMethod} · {new Date(payment.paidAt).toLocaleDateString("pt-BR")}</span>)}</div>}
              {balance > 0 && (!item.installments || item.installments.length === 0) && <div className="organizer-record-actions">
                <button onClick={() => { setPayingId(payingId === item.id ? null : item.id); setPayingInstallmentId(null); setPaymentAmount(balance.toFixed(2).replace(".", ",")); }}><Check/> Registrar pagamento/recebimento</button>
                {link && <a href={link} target="_blank" rel="noreferrer"><MessageCircle/> Lembrar no WhatsApp</a>}
              </div>}
              {payingId === item.id && <div className="organizer-payment">
                <label>Valor recebido/pago<input value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} inputMode="decimal"/></label>
                <label>Forma<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
                <button disabled={saving} onClick={() => void registerPayment(item, payingInstallmentId || undefined)}>{saving ? "Salvando..." : "Confirmar"}</button>
              </div>}
            </div>
            <div className="organizer-record-value"><strong>{money(item.amount)}</strong><small>Saldo {money(balance)}</small></div>
          </article>;
        })}</div>)}
    </section>
  );
}
