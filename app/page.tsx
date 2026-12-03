"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Barcode,
  Bell,
  Box,
  Building2,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  CircleDollarSign,
  Download,
  Home,
  ImagePlus,
  Loader2,
  LockKeyhole,
  LogOut,
  PackagePlus,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Send,
  Share,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StoreAdmin } from "./store-admin";
import { TeamView } from "./team";
import { PlatformAdmin } from "./platform-admin";
import { OrganizerView } from "./organizer";

type Product = {
  id: number;
  barcode: string;
  name: string;
  brand: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  photoUrl?: string | null;
  photoUrl2?: string | null;
};
type Customer = {
  id: number;
  name: string;
  phone: string;
  totalPurchased: number;
  purchaseCount: number;
  pendingBalance: number;
  overdueCount: number;
  latePayments: number;
  loyaltyLevel: "Novo" | "Bronze" | "Prata" | "Ouro" | "Diamante";
  paymentStatus: "Novo" | "Em dia" | "Atenção" | "Em atraso";
};
type Charge = {
  id: number;
  customerId: number;
  customerName: string;
  phone: string;
  amount: number;
  originalAmount?: number;
  paidAmount?: number;
  dueDate: string;
  status: string;
  installmentNumber: number;
};
type CustomerPayment = {
  paymentId: number;
  receivableId: number;
  saleId: number | null;
  installmentNumber: number | null;
  installmentAmount: number;
  paidAmount: number;
  paidTotal: number;
  remainingAmount: number;
  dueDate: string;
  paidAt: string;
  paymentMethod: string;
  notes: string;
  entryType: string;
};
type CustomerHistory = {
  customer: { id: number; name: string; phone: string };
  summary: {
    totalPurchased: number;
    totalPaid: number;
    openBalance: number;
    purchasesCount: number;
    pendingInstallments: number;
    loanPaidTotal: number;
    loanOpenTotal: number;
    loanTotalBorrowed: number;
  };
  installments: Array<{
    id: number;
    saleId: number;
    installmentNumber: number;
    amount: number;
    paidAmount: number;
    remainingAmount: number;
    dueDate: string;
    status: string;
    paidAt?: string | null;
  }>;
  payments: CustomerPayment[];
  loans: FinanceLoan[];
  loanPayments: Array<{
    paymentId: number;
    loanId: number;
    installmentId: number;
    paidAmount: number;
    paidAt: string;
    paymentMethod: string;
    paymentType?: string;
    notes: string;
  }>;
  purchases: Array<{
    saleId: number;
    total: number;
    soldAt: string;
    paymentMethod: string;
    installments: number;
    receiptCode?: string | null;
    description?: string;
  }>;
};
type PaymentReceipt = {
  paymentId: number;
  cashEntryId: number;
  receivableId: number;
  saleId: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  installmentNumber: number;
  installmentAmount: number;
  paidAmount: number;
  paidTotal: number;
  remainingAmount: number;
  dueDate: string;
  paidAt: string;
  paymentMethod: string;
  status: string;
};
type SupplierBill = {
  id: number;
  supplierName: string;
  description: string;
  amount: number;
  dueDate: string;
  barcodeLine: string;
  status: "overdue" | "today" | "dueSoon" | "upcoming" | "paid";
  daysUntilDue: number;
};
type CashEntry = {
  id: number | string;
  kind: "income" | "expense" | "pending";
  category: string;
  description: string;
  amount: number;
  paymentMethod: string;
  occurredAt: string;
};
type SaleReceipt = {
  receiptCode: string;
  customerName: string;
  customerPhone: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: string;
  installments: number;
  soldAt: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  installmentDates: {
    number: number;
    dueDate: string;
    amount: number;
    status: string;
  }[];
};
type FinanceLoanInstallment = {
  id: number;
  number: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  interestPaid?: number;
  remainingAmount: number;
  contractualInterest?: number;
  remainingInterest?: number;
  principalRemaining?: number;
  daysLate?: number;
  latePenalty?: number;
  lateInterest?: number;
  lateCharges?: number;
  totalDue?: number;
  status: string;
  paidAt?: string | null;
};
type FinanceLoan = {
  id: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  principal: number;
  interestRate: number;
  interestAmount: number;
  totalAmount: number;
  startDate: string;
  dueDate: string;
  installments: number;
  frequency: string;
  status: string;
  notes: string;
  graceDays?: number;
  latePenaltyRate?: number;
  lateInterestDailyRate?: number;
  lateInterestCompound?: boolean;
  lateChargeCapRate?: number;
  paidAmount: number;
  remainingAmount: number;
  installmentsDetail: FinanceLoanInstallment[];
};
type FinancePaymentReceipt = {
  id: string;
  kind: "sale" | "loan";
  paymentId: number;
  customerName: string;
  customerPhone: string;
  amount: number;
  paidAt: string;
  installmentNumber?: number | null;
  dueDate?: string | null;
  paymentMethod: string;
  paymentType?: string;
  remainingAmount: number;
  label: string;
};
type FinanceReport = {
  startDate: string;
  summary: {
    income: number;
    expenses: number;
    balance: number;
    sales: number;
    outstanding: number;
    costOfGoods: number;
    estimatedProfit: number;
    loanOutstanding: number;
    loanPrincipalActive: number;
    loanPaymentsReceived: number;
    loanOutflow: number;
  };
  entries: CashEntry[];
  receipts: SaleReceipt[];
  paymentReceipts: FinancePaymentReceipt[];
  loans: FinanceLoan[];
  loanPolicy?: {
    graceDays: number;
    latePenaltyRate: number;
    lateInterestDailyRate: number;
    lateInterestCompound: boolean;
    lateChargeCapRate: number;
    reminderDays: number[];
  };
};
type Dashboard = {
  investment: number;
  expectedRevenue: number;
  expectedProfit: number;
  salesTotal: number;
  received: number;
  pending: number;
  overdueCount: number;
  supplierPendingTotal: number;
  supplierDueSoonCount: number;
  supplierOverdueCount: number;
};
type Account = {
  tenantId: string;
  storeName: string;
  slug: string;
  ownerName: string;
  role: string;
  hasIndividualLogin: boolean;
  isPlatformAdmin?: boolean;
  storeUrl: string;
};
type Data = {
  products: Product[];
  customers: Customer[];
  charges: Charge[];
  supplierBills: SupplierBill[];
  dashboard: Dashboard;
  account?: Account;
};
const money = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    v || 0,
  );
const dateBR = (v: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(
    new Date(`${v}T12:00:00`),
  );
const empty: Data = {
  products: [],
  customers: [],
  charges: [],
  supplierBills: [],
  dashboard: {
    investment: 0,
    expectedRevenue: 0,
    expectedProfit: 0,
    salesTotal: 0,
    received: 0,
    pending: 0,
    overdueCount: 0,
    supplierPendingTotal: 0,
    supplierDueSoonCount: 0,
    supplierOverdueCount: 0,
  },
};
const API_URL = "/api/admin";
const OFFLINE_SALES_KEY = "wm_offline_sales_v1";
type OfflineSale = {
  operationId: string;
  payload: Record<string, unknown>;
  createdAt: string;
};
function readOfflineSales(): OfflineSale[] {
  try {
    const value = JSON.parse(localStorage.getItem(OFFLINE_SALES_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function writeOfflineSales(items: OfflineSale[]) {
  localStorage.setItem(OFFLINE_SALES_KEY, JSON.stringify(items));
}

async function prepareProductPhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Escolha uma foto JPG, PNG ou WebP.");
  if (file.size > 12 * 1024 * 1024)
    throw new Error(
      "A foto original é muito grande. Escolha uma imagem de até 12 MB.",
    );
  const source = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("Não foi possível abrir esta foto."));
      img.src = source;
    });
    const max = 1200,
      scale = Math.min(
        1,
        max / Math.max(image.naturalWidth, image.naturalHeight),
      );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas
      .getContext("2d")
      ?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.8);
    if (result.length > 2.7 * 1024 * 1024)
      throw new Error("A foto ficou muito grande. Tente outra imagem.");
    return result;
  } finally {
    URL.revokeObjectURL(source);
  }
}

export default function HomePage() {
  const [data, setData] = useState<Data>(empty),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [view, setView] = useState("inicio"),
    [modal, setModal] = useState<
      | "product"
      | "customer"
      | "sale"
      | "scanner"
      | "saleScanner"
      | "manualSale"
      | "supplierBill"
      | null
    >(null),
    [saving, setSaving] = useState(false);
  const [saleProductId, setSaleProductId] = useState<string>("");
  const [paymentReceipt, setPaymentReceipt] = useState<PaymentReceipt | null>(null);
  const [customerHistory, setCustomerHistory] = useState<CustomerHistory | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState(""),
    [toast, setToast] = useState(""),
    [offlineCount, setOfflineCount] = useState(0);
  const syncingOffline = useRef(false);
  async function api(action: string, payload: Record<string, unknown> = {}) {
    const token = localStorage.getItem("wm_session") || "";
    const r = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, ...payload }),
    });
    const j = await r.json();
    if (
      r.status === 401 &&
      !["login", "email_login", "signup_owner"].includes(action)
    ) {
      localStorage.removeItem("wm_session");
      setAuthenticated(false);
    }
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  async function load() {
    try {
      const session = await api("session_check");
      if (session?.account?.isPlatformAdmin) {
        // A conta Master não deve carregar nem exibir os dados operacionais da WM Vendas.
        setData({ ...empty, account: session.account });
        setView("plataforma");
        setAuthenticated(true);
        setError("");
        return;
      }

      const j = await api("list");
      setData(j);
      setAuthenticated(true);
      setError("");
    } catch {
      setError("Não foi possível carregar seus dados agora.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const token = localStorage.getItem("wm_session");
    if (token) void load();
    else setLoading(false);
  }, []);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js");
  }, []);
  useEffect(() => {
    if (!authenticated) return;
    setOfflineCount(readOfflineSales().length);
    const reconnect = () => void syncOfflineSales();
    window.addEventListener("online", reconnect);
    if (navigator.onLine) void syncOfflineSales();
    return () => window.removeEventListener("online", reconnect);
  }, [authenticated]);
  useEffect(() => {
    if (
      !authenticated ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    )
      return;
    const key = `wm-supplier-alert-${new Date().toISOString().slice(0, 10)}`;
    if (localStorage.getItem(key) || !data.dashboard.supplierDueSoonCount)
      return;
    new Notification("WM Vendas — boletos próximos", {
      body: `${data.dashboard.supplierDueSoonCount} boleto(s) vencem nos próximos 3 dias.`,
      icon: "/favicon.svg",
    });
    localStorage.setItem(key, "1");
  }, [authenticated, data.dashboard.supplierDueSoonCount]);
  function notify(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 2600);
  }
  async function submit(action: string, payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const j = await api(action, payload);
      await load();
      setModal(null);
      if (action === "create_product" || action === "update_product")
        setEditingProduct(null);
      notify(j.message || "Salvo com sucesso");
      return j;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Não foi possível salvar");
      throw e;
    } finally {
      setSaving(false);
    }
  }
  async function submitExpressSale(
    action: string,
    payload: Record<string, unknown>,
  ) {
    setSaving(true);
    const operationId = String(payload.operationId || crypto.randomUUID());
    const safePayload = { ...payload, operationId };
    try {
      const j = await api(action, safePayload);
      await load();
      notify(j.message || "Venda concluída");
      return j;
    } catch (e) {
      if (!navigator.onLine || e instanceof TypeError) {
        const queue = readOfflineSales();
        if (!queue.some((item) => item.operationId === operationId))
          writeOfflineSales([
            ...queue,
            {
              operationId,
              payload: safePayload,
              createdAt: new Date().toISOString(),
            },
          ]);
        setOfflineCount(readOfflineSales().length);
        notify(
          "Venda salva no celular. Será sincronizada quando a internet voltar.",
        );
        return { queued: true, operationId };
      }
      notify(
        e instanceof Error ? e.message : "Não foi possível concluir a venda",
      );
      throw e;
    } finally {
      setSaving(false);
    }
  }
  async function syncOfflineSales() {
    if (syncingOffline.current || !navigator.onLine || !authenticated) return;
    const queue = readOfflineSales();
    if (!queue.length) {
      setOfflineCount(0);
      return;
    }
    syncingOffline.current = true;
    const remaining: OfflineSale[] = [];
    let synced = 0;
    for (const item of queue) {
      try {
        await api("create_express_sale", item.payload);
        synced++;
      } catch {
        remaining.push(item);
      }
    }
    writeOfflineSales(remaining);
    setOfflineCount(remaining.length);
    syncingOffline.current = false;
    if (synced) {
      await load();
      notify(`${synced} venda(s) offline sincronizada(s).`);
    }
  }
  async function login(action: string, payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const j = await api(action, payload);
      localStorage.setItem("wm_session", j.token);
      setAuthenticated(true);
      setLoading(true);
      await load();
    } finally {
      setSaving(false);
    }
  }
  async function logout() {
    try {
      await api("logout");
    } catch {}
    localStorage.removeItem("wm_session");
    setAuthenticated(false);
    setData(empty);
    setView("inicio");
  }
  const visibleProducts = useMemo(
    () =>
      data.products.filter((p) =>
        `${p.name} ${p.brand} ${p.barcode}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [data.products, search],
  );
  const alertCount = useMemo(
    () =>
      data.charges.filter(
        (c) =>
          c.status === "overdue" ||
          Math.ceil(
            (new Date(`${c.dueDate}T12:00:00`).getTime() - Date.now()) /
              86400000,
          ) <= 3,
      ).length +
      data.supplierBills.filter(
        (b) => b.status !== "paid" && b.daysUntilDue <= 3,
      ).length +
      data.products.filter((p) => p.salePrice <= 0 || p.stock <= 1).length,
    [data],
  );
  function openSale(scan = false) {
    setSaleProductId("");
    setModal(scan ? "saleScanner" : "sale");
  }
  async function sellScanned(code: string) {
    const clean = code.trim();
    try {
      const result = await api("barcode_lookup", { barcode: clean });
      if (!result.found || !result.registered) {
        setEditingProduct(null);
        sessionStorage.setItem("wm-scanned-code", clean);
        setModal("product");
        notify("Produto não cadastrado. Complete o pré-cadastro.");
        return;
      }
      const found = result.product;
      const product: Product = {
        id: Number(found.id),
        barcode: clean,
        name: String(found.name || "Produto"),
        brand: String(found.brand || "Outros"),
        costPrice: Number(found.costPrice || 0),
        salePrice: Number(found.salePrice || 0),
        stock: Number(found.stock || 0),
        photoUrl: found.imageUrl || null,
        photoUrl2: found.imageUrl2 || null,
      };
      setData((current) => ({
        ...current,
        products: current.products.some((item) => item.id === product.id)
          ? current.products.map((item) =>
              item.id === product.id ? { ...item, ...product } : item,
            )
          : [...current.products, product],
      }));
      if (product.salePrice <= 0) {
        setEditingProduct(product);
        setModal("product");
        notify(
          `${product.name} está pré-cadastrado. Informe os preços e o estoque.`,
        );
        return;
      }
      if (product.stock < 1) {
        setEditingProduct(product);
        setModal("product");
        notify(
          `${product.name} está sem estoque. Faça a entrada da mercadoria.`,
        );
        return;
      }
      setSaleProductId(String(product.id));
      setModal("sale");
      notify(`${product.name} adicionado por ${money(product.salePrice)}`);
    } catch (e) {
      setModal(null);
      notify(
        e instanceof Error
          ? e.message
          : "Não foi possível consultar este produto.",
      );
    }
  }
  const role = data.account?.role || "owner",
    canManage = role === "owner" || role === "admin";
  const items: [string, any, string][] = [
    ["inicio", Home, "Início"],
    ["produtos", ShoppingBag, "Produtos"],
    ["vendas", CircleDollarSign, "Vendas"],
    ["clientes", Users, "Clientes"],
    ["cobrancas", Bell, "Cobranças"],
    ...(canManage
      ? ([
          ["fornecedores", ReceiptText, "Boletos"],
          ["financeiro", Wallet, "Financeiro"],
          ["organizar", CalendarClock, "Meu Dia"],
          ["loja", Store, "Loja"],
          ["equipe", UserPlus, "Equipe"],
        ] as [string, any, string][])
      : []),
    ...(data.account?.isPlatformAdmin
      ? ([["plataforma", Building2, "Lojistas"]] as [string, any, string][])
      : []),
  ];
  if (!authenticated) return <LoginScreen login={login} loading={saving} />;

  // Painel Master isolado: sem menu, dashboard, clientes, vendas ou estoque da loja.
  if (data.account?.isPlatformAdmin) {
    return (
      <main className="min-h-screen platform-admin-shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">WM</span>
            <div>
              <strong>WM Vendas</strong>
              <small>Administração da plataforma</small>
            </div>
          </div>
          <div className="top-actions">
            <span className="platform-admin-label">ACESSO MASTER</span>
            <button className="icon-btn" aria-label="Sair" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </header>
        <section className="content platform-admin-content">
          {loading ? (
            <div className="center"><Loader2 className="spin" /> Carregando administração…</div>
          ) : error ? (
            <div className="error">
              <AlertCircle />
              {error}
              <Button onClick={load}>Tentar novamente</Button>
            </div>
          ) : (
            <PlatformAdmin api={api} notify={notify} />
          )}
        </section>
        {toast && (
          <div className="toast">
            <Check />
            {toast}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-24 lg:pb-8">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            {(data.account?.storeName || "WM")
              .split(/\s+/)
              .map((x) => x[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <div>
            <strong>{data.account?.storeName || "WM Vendas"}</strong>
            <small>{data.account?.ownerName || "Walquíria Maia"}</small>
          </div>
        </div>
        <div className="top-actions">
          {offlineCount > 0 && (
            <span className="offline-badge">
              <span>{offlineCount}</span> pendente(s)
            </span>
          )}
          <InstallButton compact />
          <button className="icon-btn" aria-label="Sair" onClick={logout}>
            <LogOut />
          </button>
          <button
            className="icon-btn"
            aria-label="Central de alertas"
            onClick={() => setView("alertas")}
          >
            <Bell />
            <i>{alertCount}</i>
          </button>
        </div>
      </header>
      <div className="mobile-install">
        <InstallButton />
      </div>
      <div className="app-shell">
        <aside className="sidebar">
          <nav>
            {items.map(([id, Icon, label]) => (
              <button
                key={id}
                className={view === id ? "active" : ""}
                onClick={() => setView(id)}
              >
                <Icon />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="signature">
            <Sparkles />
            <span>
              Feito para vender
              <br />
              <b>com tranquilidade</b>
            </span>
          </div>
        </aside>
        <section className="content">
          {loading ? (
            <div className="center">
              <Loader2 className="spin" /> Carregando…
            </div>
          ) : error ? (
            <div className="error">
              <AlertCircle />
              {error}
              <Button onClick={load}>Tentar novamente</Button>
            </div>
          ) : (
            <>
              {view === "inicio" && (
                <DashboardView
                  data={data}
                  open={setModal}
                  openSale={openSale}
                  setView={setView}
                />
              )}
              {view === "alertas" && (
                <AlertsView
                  data={data}
                  setView={setView}
                  editProduct={(product) => {
                    setEditingProduct(product);
                    setModal("product");
                  }}
                />
              )}
              {view === "produtos" && (
                <ProductsView
                  products={visibleProducts}
                  search={search}
                  setSearch={setSearch}
                  open={() => {
                    setEditingProduct(null);
                    setModal("product");
                  }}
                  edit={(product) => {
                    setEditingProduct(product);
                    setModal("product");
                  }}
                />
              )}
              {view === "clientes" && (
                <CustomersView
                  customers={data.customers}
                  open={() => setModal("customer")}
                  openHistory={async (customer) => {
                    try {
                      const j = await api("customer_history", { customerId: customer.id });
                      setCustomerHistory(j as CustomerHistory);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : "Não foi possível carregar o histórico.");
                    }
                  }}
                />
              )}
              {view === "vendas" && (
                <SalesView
                  data={data}
                  open={() => openSale(false)}
                  scan={() => openSale(true)}
                  openManual={() => setModal("manualSale")}
                />
              )}
              {view === "cobrancas" && (
                <ChargesView
                  charges={data.charges}
                  pay={async (id, details) => {
                    const j = await submit("mark_paid", { id, ...details });
                    if (j?.receipt) setPaymentReceipt(j.receipt as PaymentReceipt);
                    return j;
                  }}
                />
              )}
              {view === "fornecedores" && (
                <SupplierBillsView
                  bills={data.supplierBills}
                  dashboard={data.dashboard}
                  open={() => setModal("supplierBill")}
                  pay={(id) => submit("mark_supplier_bill_paid", { id })}
                />
              )}
              {view === "financeiro" && (
                <FinanceView
                  api={api}
                  notify={notify}
                  customers={data.customers}
                  charges={data.charges}
                  reloadData={load}
                  openCustomerHistory={async (customer) => {
                    try {
                      const j = await api("customer_history", { customerId: customer.id });
                      setCustomerHistory(j as CustomerHistory);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : "Não foi possível carregar o histórico.");
                    }
                  }}
                />
              )}
              {view === "organizar" && <OrganizerView api={api} notify={notify} customers={data.customers.map(customer => ({ id: customer.id, name: customer.name, phone: customer.phone }))} />}
              {view === "loja" && <StoreAdmin api={api} notify={notify} />}
              {view === "equipe" && canManage && (
                <TeamView
                  api={api}
                  notify={notify}
                  currentRole={role}
                  hasIndividualLogin={!!data.account?.hasIndividualLogin}
                />
              )}
              {view === "plataforma" && data.account?.isPlatformAdmin && (
                <PlatformAdmin api={api} notify={notify} />
              )}
            </>
          )}
        </section>
      </div>
      <nav className="bottom-nav">
        {items.map(([id, Icon, label]) => (
          <button
            key={id}
            className={view === id ? "active" : ""}
            onClick={() => (id === "vendas" ? openSale(true) : setView(id))}
          >
            <Icon />
            <span>{id === "cobrancas" ? "Cobrar" : label}</span>
          </button>
        ))}
      </nav>
      <ProductDialog
        open={modal === "product"}
        close={() => setModal(null)}
        save={submit}
        saving={saving}
        scan={() => setModal("scanner")}
        lookup={(barcode) => api("barcode_lookup", { barcode })}
        onExisting={(id) => {
          const existing = data.products.find((item) => item.id === id);
          if (existing) {
            setEditingProduct(existing);
            notify(
              "Produto já cadastrado. Preços e estoque carregados para edição.",
            );
          }
        }}
        product={editingProduct}
      />
      <CustomerDialog
        open={modal === "customer"}
        close={() => setModal(null)}
        save={submit}
        saving={saving}
      />
      <SaleDialog
        open={modal === "sale"}
        close={() => setModal(null)}
        save={submitExpressSale}
        saving={saving}
        data={data}
        initialProductId={saleProductId}
      />
      <ManualSaleDialog
        open={modal === "manualSale"}
        close={() => setModal(null)}
        save={submit}
        saving={saving}
        customers={data.customers}
      />
      <SupplierBillDialog
        open={modal === "supplierBill"}
        close={() => setModal(null)}
        save={submit}
        saving={saving}
      />
      <PaymentReceiptDialog receipt={paymentReceipt} close={() => setPaymentReceipt(null)} />
      <CustomerHistoryDialog
        history={customerHistory}
        close={() => setCustomerHistory(null)}
        openReceipt={(payment) => {
          const h = customerHistory;
          if (!h) return;
          setPaymentReceipt({
            paymentId: payment.paymentId,
            cashEntryId: 0,
            receivableId: payment.receivableId,
            saleId: payment.saleId || 0,
            customerId: h.customer.id,
            customerName: h.customer.name,
            customerPhone: h.customer.phone,
            installmentNumber: payment.installmentNumber || 0,
            installmentAmount: payment.installmentAmount,
            paidAmount: payment.paidAmount,
            paidTotal: payment.paidTotal,
            remainingAmount: payment.remainingAmount,
            dueDate: payment.dueDate,
            paidAt: payment.paidAt,
            paymentMethod: payment.paymentMethod,
            status: payment.remainingAmount > 0 ? "pending" : "paid",
          });
        }}
      />
      <ScannerDialog
        open={modal === "scanner"}
        close={() => setModal("product")}
        onCode={(code) => {
          sessionStorage.setItem("wm-scanned-code", code);
          setModal("product");
        }}
      />
      <ScannerDialog
        open={modal === "saleScanner"}
        close={() => setModal(null)}
        onCode={sellScanned}
        purpose="sale"
      />
      {toast && (
        <div className="toast">
          <Check />
          {toast}
        </div>
      )}
    </main>
  );
}

function LoginScreen({
  login,
  loading,
}: {
  login: (action: string, payload: Record<string, unknown>) => Promise<void>;
  loading: boolean;
}) {
  const [mode, setMode] = useState<"email" | "pin" | "bootstrap">("email"),
    [error, setError] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await login(mode === "pin" ? "login" : mode === "bootstrap" ? "platform_bootstrap_admin" : "email_login", values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar");
    }
  }
  return (
    <main className="login-page">
      <section className="login-card multi-login">
        <span className="login-mark">WM</span>
        <small>GESTÃO E LOJA VIRTUAL</small>
        <h1>{mode === "pin" ? "Acesso WM Vendas" : mode === "bootstrap" ? "Configurar administração" : "Entre na sua conta"}</h1>
        <p>
          {mode === "pin"
            ? "Acesso de 6 números da Walquíria."
            : mode === "bootstrap"
              ? "Crie seu acesso pessoal de superadministrador. Esta configuração só pode ser feita uma vez."
              : "Acesse a gestão exclusiva da sua empresa."}
        </p>
        <div className="login-modes">
          <button
            type="button"
            className={mode === "email" ? "active" : ""}
            onClick={() => {
              setMode("email");
              setError("");
            }}
          >
            E-mail e senha
          </button>
          <button
            type="button"
            className={mode === "pin" ? "active" : ""}
            onClick={() => {
              setMode("pin");
              setError("");
            }}
          >
            PIN antigo
          </button>
          <button
            type="button"
            className={mode === "bootstrap" ? "active" : ""}
            onClick={() => {
              setMode("bootstrap");
              setError("");
            }}
          >
            Primeiro acesso admin
          </button>
        </div>
        <form onSubmit={send}>
          {mode === "pin" ? (
            <>
              <Label htmlFor="pin">PIN de acesso</Label>
              <div className="pin-field">
                <LockKeyhole />
                <Input id="pin" name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="current-password" placeholder="••••••" required autoFocus />
              </div>
            </>
          ) : mode === "bootstrap" ? (
            <>
              <Label htmlFor="pin">PIN atual da WM Vendas</Label>
              <Input id="pin" name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" placeholder="6 números" required autoFocus />
              <Label htmlFor="email">Seu e-mail administrativo</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required placeholder="seu e-mail pessoal" />
              <Label htmlFor="password">Crie uma senha forte</Label>
              <Input id="password" name="password" type="password" minLength={12} autoComplete="new-password" required placeholder="Mínimo de 12 caracteres" />
            </>
          ) : (
            <>
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required autoFocus placeholder="voce@exemplo.com" />
              <Label htmlFor="password">Senha</Label>
              <Input id="password" name="password" type="password" minLength={8} autoComplete="current-password" required placeholder="Mínimo de 8 caracteres" />
            </>
          )}
          {error && (
            <span className="login-error">
              <AlertCircle />
              {error}
            </span>
          )}
          <Button type="submit" disabled={loading}>
            {loading ? <Loader2 className="spin" /> : <LockKeyhole />} Entrar
          </Button>
        </form>
        <a
          className="login-contact"
          href="https://wa.me/5591984855557?text=Ol%C3%A1%21%20Quero%20ter%20minha%20pr%C3%B3pria%20loja%20online%20no%20WM%20Vendas."
          target="_blank"
          rel="noreferrer"
        >
          <Store /> Quero minha própria loja online
        </a>
        <footer>
          Novos acessos são criados pela administração. Seus dados ficam
          protegidos e separados.
        </footer>
      </section>
    </main>
  );
}

function PageTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <small>{eyebrow}</small>
        <h1>{title}</h1>
      </div>
      {action}
    </div>
  );
}
function InstallButton({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<{
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    } | null>(null),
    [help, setHelp] = useState(false),
    [installed, setInstalled] = useState(false);
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(
        event as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        },
      );
    };
    const done = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed)
    return compact ? (
      <span className="installed-badge">
        <Check /> Instalado
      </span>
    ) : null;
  async function install() {
    if (prompt) {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setPrompt(null);
    } else setHelp(true);
  }
  return (
    <>
      <Button
        className={compact ? "install-compact" : "install-wide"}
        variant={compact ? "outline" : "default"}
        onClick={install}
      >
        <Download />
        {compact ? "Instalar" : "Instalar WM Vendas no celular"}
      </Button>
      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instalar no celular</DialogTitle>
            <DialogDescription>
              O aplicativo ficará com um ícone na tela inicial, como os outros
              aplicativos.
            </DialogDescription>
          </DialogHeader>
          <div className="install-steps">
            <div>
              <span>1</span>
              <Share />
              <p>
                <b>No iPhone</b>Toque em Compartilhar e depois em “Adicionar à
                Tela de Início”.
              </p>
            </div>
            <div>
              <span>2</span>
              <Smartphone />
              <p>
                <b>No Android</b>Abra o menu do navegador e toque em “Instalar
                aplicativo”.
              </p>
            </div>
          </div>
          <Button onClick={() => setHelp(false)}>Entendi</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
function DashboardView({
  data,
  open,
  openSale,
  setView,
}: {
  data: Data;
  open: (v: any) => void;
  openSale: (scan?: boolean) => void;
  setView: (v: string) => void;
}) {
  const d = data.dashboard;
  return (
    <>
      <PageTitle
        eyebrow="VISÃO GERAL"
        title="Olá, Walquíria 👋"
        action={
          <Button onClick={() => openSale(true)}>
            <Barcode /> Vender com câmera
          </Button>
        }
      />
      <div className="stats">
        <article className="stat primary">
          <div>
            <small>Vendas realizadas</small>
            <strong>{money(d.salesTotal)}</strong>
            <span>valor total vendido</span>
          </div>
          <span className="stat-icon">
            <TrendingUp />
          </span>
        </article>
        <article className="stat">
          <div>
            <small>Lucro previsto</small>
            <strong>{money(d.expectedProfit)}</strong>
            <span>em todo o estoque</span>
          </div>
          <span className="stat-icon gold">
            <Sparkles />
          </span>
        </article>
        <article className="stat">
          <div>
            <small>A receber</small>
            <strong>{money(d.pending)}</strong>
            <span>{d.overdueCount} cobrança(s) atrasada(s)</span>
          </div>
          <span className="stat-icon pink">
            <Wallet />
          </span>
        </article>
      </div>
      {(d.supplierDueSoonCount > 0 || d.supplierOverdueCount > 0) && (
        <button
          className="supplier-reminder"
          onClick={() => setView("fornecedores")}
        >
          <CalendarClock />
          <span>
            <b>
              {d.supplierOverdueCount
                ? `${d.supplierOverdueCount} boleto(s) de fornecedor vencido(s)`
                : `${d.supplierDueSoonCount} boleto(s) vencem em até 3 dias`}
            </b>
            <small>Total pendente: {money(d.supplierPendingTotal)}</small>
          </span>
          <ChevronRight />
        </button>
      )}
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <small>ATALHOS</small>
              <h2>O que vamos fazer?</h2>
            </div>
          </div>
          <div className="quick-grid">
            <button onClick={() => open("product")}>
              <span>
                <PackagePlus />
              </span>
              <b>Novo produto</b>
              <small>Cadastre pelo código</small>
              <ChevronRight />
            </button>
            <button onClick={() => openSale(true)}>
              <span>
                <Barcode />
              </span>
              <b>Vender com câmera</b>
              <small>Leia o código e veja o preço</small>
              <ChevronRight />
            </button>
            <button onClick={() => open("customer")}>
              <span>
                <UserPlus />
              </span>
              <b>Novo cliente</b>
              <small>Nome e WhatsApp</small>
              <ChevronRight />
            </button>
            <button onClick={() => setView("cobrancas")}>
              <span>
                <Bell />
              </span>
              <b>Ver cobranças</b>
              <small>Próximas e atrasadas</small>
              <ChevronRight />
            </button>
            <button onClick={() => open("supplierBill")}>
              <span>
                <ReceiptText />
              </span>
              <b>Novo boleto</b>
              <small>Conta de fornecedor</small>
              <ChevronRight />
            </button>
          </div>
        </section>
        <section className="panel charges-preview">
          <div className="panel-head">
            <div>
              <small>PRÓXIMOS RECEBIMENTOS</small>
              <h2>Cobranças</h2>
            </div>
            <button onClick={() => setView("cobrancas")}>Ver todas</button>
          </div>
          {data.charges.slice(0, 4).map((c) => (
            <ChargeRow key={c.id} c={c} />
          ))}
          {!data.charges.length && (
            <Empty icon={Bell} text="Nenhuma cobrança pendente" />
          )}
        </section>
      </div>
      <section className="stock-strip">
        <div>
          <Box />
          <span>
            <small>Investido em estoque</small>
            <b>{money(d.investment)}</b>
          </span>
        </div>
        <div>
          <ShoppingBag />
          <span>
            <small>Produtos cadastrados</small>
            <b>{data.products.length} itens</b>
          </span>
        </div>
        <div>
          <TrendingUp />
          <span>
            <small>Faturamento possível</small>
            <b>{money(d.expectedRevenue)}</b>
          </span>
        </div>
        <div className="stock-profit">
          <CircleDollarSign />
          <span>
            <small>Lucro geral previsto</small>
            <b>{money(d.expectedProfit)}</b>
          </span>
        </div>
      </section>
    </>
  );
}
function AlertsView({
  data,
  setView,
  editProduct,
}: {
  data: Data;
  setView: (view: string) => void;
  editProduct: (product: Product) => void;
}) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const dueIn = (value: string) =>
    Math.ceil(
      (new Date(`${value}T12:00:00`).getTime() - today.getTime()) / 86400000,
    );
  const overdue = data.charges.filter((c) => c.status === "overdue"),
    upcoming = data.charges.filter(
      (c) => c.status !== "overdue" && dueIn(c.dueDate) <= 3,
    ),
    bills = data.supplierBills.filter(
      (b) => b.status !== "paid" && b.daysUntilDue <= 3,
    ),
    low = data.products.filter((p) => p.salePrice > 0 && p.stock <= 1),
    pending = data.products.filter((p) => p.salePrice <= 0);
  const total =
    overdue.length +
    upcoming.length +
    bills.length +
    low.length +
    pending.length;
  return (
    <>
      <PageTitle eyebrow="ORGANIZAÇÃO" title="Central de alertas" />
      <div className="alert-summary">
        <Bell />
        <div>
          <strong>
            {total
              ? `${total} ponto${total === 1 ? "" : "s"} para acompanhar`
              : "Tudo em dia"}
          </strong>
          <span>
            {total
              ? "Comece pelos alertas urgentes."
              : "Nenhuma pendência importante agora."}
          </span>
        </div>
      </div>
      <section className="alerts-grid">
        <article className="alert-panel urgent">
          <header>
            <span>
              <Bell />
            </span>
            <div>
              <small>URGENTE</small>
              <h2>Clientes em atraso</h2>
            </div>
            <b>{overdue.length}</b>
          </header>
          {overdue.slice(0, 4).map((c) => (
            <button key={c.id} onClick={() => setView("cobrancas")}>
              <div>
                <strong>{c.customerName}</strong>
                <small>
                  Venceu em {dateBR(c.dueDate)} · Parcela {c.installmentNumber}
                </small>
              </div>
              <b>{money(c.amount)}</b>
              <ChevronRight />
            </button>
          ))}
          {!overdue.length && <p>Nenhum cliente inadimplente.</p>}
          <footer onClick={() => setView("cobrancas")}>
            Abrir cobranças <ChevronRight />
          </footer>
        </article>
        <article className="alert-panel today">
          <header>
            <span>
              <CalendarClock />
            </span>
            <div>
              <small>PRÓXIMOS 3 DIAS</small>
              <h2>Recebimentos e boletos</h2>
            </div>
            <b>{upcoming.length + bills.length}</b>
          </header>
          {upcoming.slice(0, 2).map((c) => (
            <button key={`c-${c.id}`} onClick={() => setView("cobrancas")}>
              <div>
                <strong>Receber de {c.customerName}</strong>
                <small>{dateBR(c.dueDate)}</small>
              </div>
              <b>{money(c.amount)}</b>
              <ChevronRight />
            </button>
          ))}
          {bills.slice(0, 2).map((b) => (
            <button key={`b-${b.id}`} onClick={() => setView("fornecedores")}>
              <div>
                <strong>{b.supplierName}</strong>
                <small>
                  {b.daysUntilDue < 0
                    ? "Boleto vencido"
                    : b.daysUntilDue === 0
                      ? "Vence hoje"
                      : `Vence em ${b.daysUntilDue} dia(s)`}
                </small>
              </div>
              <b>{money(b.amount)}</b>
              <ChevronRight />
            </button>
          ))}
          {!upcoming.length && !bills.length && (
            <p>Nenhum vencimento próximo.</p>
          )}
        </article>
        <article className="alert-panel stock">
          <header>
            <span>
              <ShoppingBag />
            </span>
            <div>
              <small>CATÁLOGO</small>
              <h2>Produtos para revisar</h2>
            </div>
            <b>{low.length + pending.length}</b>
          </header>
          {low.slice(0, 2).map((p) => (
            <button key={`s-${p.id}`} onClick={() => editProduct(p)}>
              <div>
                <strong>{p.name}</strong>
                <small>
                  {p.stock === 0 ? "Sem estoque" : "Última unidade"}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
          {pending.slice(0, 2).map((p) => (
            <button key={`p-${p.id}`} onClick={() => editProduct(p)}>
              <div>
                <strong>{p.name}</strong>
                <small>Pré-cadastro aguardando preço</small>
              </div>
              <ChevronRight />
            </button>
          ))}
          {!low.length && !pending.length && (
            <p>Estoque e catálogo sem pendências.</p>
          )}
          <footer onClick={() => setView("produtos")}>
            Ver produtos <ChevronRight />
          </footer>
        </article>
      </section>
    </>
  );
}
function ProductsView({
  products,
  search,
  setSearch,
  open,
  edit,
}: {
  products: Product[];
  search: string;
  setSearch: (v: string) => void;
  open: () => void;
  edit: (product: Product) => void;
}) {
  return (
    <>
      <PageTitle
        eyebrow="CATÁLOGO"
        title="Meus produtos"
        action={
          <Button onClick={open}>
            <Plus /> Novo produto
          </Button>
        }
      />
      <div className="search">
        <Search />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar nome, marca ou código…"
        />
      </div>
      <div className="product-grid">
        {products.map((p) => {
          const preregistered = p.salePrice <= 0;
          const available = !preregistered && p.stock >= 1;
          return (
            <article className="product-card" key={p.id}>
              <div
                className={
                  p.photoUrl ? "product-visual has-photo" : "product-visual"
                }
              >
                {p.photoUrl ? (
                  <img
                    src={p.photoUrl}
                    alt={p.name}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      objectPosition: "center",
                      padding: "8px",
                    }}
                  />
                ) : (
                  <ShoppingBag />
                )}
                <span>{p.brand}</span>
              </div>
              <div>
                <small>#{p.barcode}</small>
                <div
                  className={`product-status ${available ? "active" : preregistered ? "preregistered" : "out-of-stock"}`}
                >
                  {available
                    ? "Disponível"
                    : preregistered
                      ? "Pré-cadastrado"
                      : "Sem estoque"}
                </div>
                <h3>{p.name}</h3>
                <p>
                  <b>{preregistered ? "Preço pendente" : money(p.salePrice)}</b>
                  <span>{p.stock} em estoque</span>
                </p>
                <footer>
                  <span>
                    {p.costPrice > 0
                      ? `Custo ${money(p.costPrice)}`
                      : "Custo pendente"}
                  </span>
                  {!preregistered && (
                    <span className="profit">
                      Lucro {money(p.salePrice - p.costPrice)}
                    </span>
                  )}
                </footer>
                <Button
                  type="button"
                  variant="outline"
                  className="edit-product"
                  onClick={() => edit(p)}
                >
                  <Pencil />{" "}
                  {preregistered || p.stock < 1
                    ? "Dar entrada / editar"
                    : "Editar produto"}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      {!products.length && (
        <Empty icon={ShoppingBag} text="Cadastre seu primeiro produto" />
      )}
    </>
  );
}
function CustomersView({
  customers,
  open,
  openHistory,
}: {
  customers: Customer[];
  open: () => void;
  openHistory: (customer: Customer) => void;
}) {
  return (
    <>
      <PageTitle
        eyebrow="RELACIONAMENTO"
        title="Clientes"
        action={
          <Button onClick={open}>
            <Plus /> Novo cliente
          </Button>
        }
      />
      <section className="customer-grid">
        {customers.map((c) => {
          const paymentTone =
            c.paymentStatus === "Em atraso"
              ? "danger"
              : c.paymentStatus === "Atenção"
                ? "warning"
                : c.paymentStatus === "Em dia"
                  ? "good"
                  : "neutral";
          return (
            <article className="customer-card" key={c.id}>
              <header>
                <span className="avatar">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <b>{c.name}</b>
                  <small>{c.phone || "Sem telefone"}</small>
                </div>
                {c.phone && (
                  <a
                    href={`https://wa.me/55${c.phone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
              </header>
              <div className="customer-badges">
                <span
                  className={`loyalty loyalty-${c.loyaltyLevel.toLowerCase()}`}
                >
                  ★ {c.loyaltyLevel}
                </span>
                <span className={`payment-status ${paymentTone}`}>
                  {c.paymentStatus}
                </span>
              </div>
              <div className="customer-metrics">
                <div>
                  <small>Total comprado</small>
                  <b>{money(c.totalPurchased)}</b>
                </div>
                <div>
                  <small>Saldo pendente</small>
                  <b>{money(c.pendingBalance)}</b>
                </div>
                <div>
                  <small>Compras</small>
                  <b>{c.purchaseCount}</b>
                </div>
              </div>
              {c.overdueCount > 0 && (
                <p className="customer-alert">
                  {c.overdueCount}{" "}
                  {c.overdueCount === 1
                    ? "parcela vencida"
                    : "parcelas vencidas"}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                className="customer-history-button"
                onClick={() => openHistory(c)}
              >
                <ReceiptText /> Histórico financeiro
              </Button>
            </article>
          );
        })}
        {!customers.length && (
          <section className="panel">
            <Empty icon={Users} text="Cadastre sua primeira cliente" />
          </section>
        )}
      </section>
    </>
  );
}
function CustomerHistoryDialog({
  history,
  close,
  openReceipt,
}: {
  history: CustomerHistory | null;
  close: () => void;
  openReceipt: (payment: CustomerPayment) => void;
}) {
  const [tab, setTab] = useState("resumo");
  const methodLabels: Record<string, string> = {
    dinheiro: "Dinheiro",
    pix: "PIX",
    cartao: "Cartão",
    transferencia: "Transferência",
    outro: "Outro",
  };
  function debtorReportText() {
    if (!history) return "";
    const loanLines = history.loans.flatMap((loan) => [
      `Empréstimo #${loan.id}: ${money(loan.principal)} + ${money(loan.interestAmount)} de juros = ${money(loan.totalAmount)}`,
      ...loan.installmentsDetail.map((item) => {
        const late = Number(item.daysLate || 0);
        const charges = Number(item.lateCharges || 0);
        return `  Parcela ${item.number}: venc. ${new Date(item.dueDate+"T12:00:00").toLocaleDateString("pt-BR")} • devido ${money(item.totalDue ?? item.amount)} • pago ${money(item.paidAmount)} • saldo ${money(item.remainingAmount)}${late ? ` • ${late} dia(s) de atraso • encargos ${money(charges)}` : ""}`;
      }),
    ]);
    return [
      "RELATÓRIO FINANCEIRO — WM VENDAS",
      `Data: ${new Date().toLocaleString("pt-BR")}`,
      `Cliente: ${history.customer.name}`,
      `WhatsApp: ${history.customer.phone || "Não informado"}`,
      "",
      `Total comprado: ${money(history.summary.totalPurchased)}`,
      `Total pago em compras: ${money(history.summary.totalPaid)}`,
      `Saldo de compras: ${money(history.summary.openBalance)}`,
      `Total emprestado: ${money(history.summary.loanTotalBorrowed)}`,
      `Pago de empréstimos: ${money(history.summary.loanPaidTotal)}`,
      `Saldo de empréstimos: ${money(history.summary.loanOpenTotal)}`,
      "",
      "EMPRÉSTIMOS E PARCELAS",
      ...(loanLines.length ? loanLines : ["Nenhum empréstimo registrado."]),
      "",
      "Este relatório é um demonstrativo do cadastro financeiro do WM Vendas."
    ].join("\\n");
  }
  function sendDebtorReport() {
    if (!history) return;
    const phone = history.customer.phone.replace(/\\D/g, "");
    const target = phone ? `55${phone.replace(/^55/, "")}` : "";
    const url = target
      ? `https://wa.me/${target}?text=${encodeURIComponent(debtorReportText())}`
      : `https://wa.me/?text=${encodeURIComponent(debtorReportText())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }
  function printDebtorReport() {
    if (!history) return;
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) return;
    const text = debtorReportText().replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório financeiro</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:780px;margin:auto;color:#2d2025}h1{color:#7b2448}pre{white-space:pre-wrap;line-height:1.55;font:14px Arial,sans-serif}.box{border:1px solid #eadbe1;border-radius:14px;padding:22px}</style></head><body><h1>WM Vendas</h1><div class="box"><pre>${text}</pre></div><script>window.onload=()=>setTimeout(()=>window.print(),250)</script></body></html>`);
    win.document.close();
  }
  return (
    <Dialog open={!!history} onOpenChange={(open) => !open && close()}>
      <DialogContent className="customer-history-dialog">
        <DialogHeader>
          <DialogTitle>Histórico financeiro</DialogTitle>
          <DialogDescription>
            {history ? history.customer.name + (history.customer.phone ? " • " + history.customer.phone : "") : ""}
          </DialogDescription>
        </DialogHeader>
        {history && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={printDebtorReport}><Download /> Relatório / PDF</Button>
            <Button type="button" onClick={sendDebtorReport}><Send /> Enviar ao devedor</Button>
          </div>
        )}
        {history && (
          <>
            <div className="stats mini">
              <article className="stat"><small>Total comprado</small><strong>{money(history.summary.totalPurchased)}</strong></article>
              <article className="stat"><small>Total recebido</small><strong>{money(history.summary.totalPaid)}</strong></article>
              <article className="stat"><small>Em aberto</small><strong>{money(history.summary.openBalance)}</strong></article>
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="resumo">Parcelas</TabsTrigger>
                <TabsTrigger value="pagamentos">Pagamentos</TabsTrigger>
                <TabsTrigger value="compras">Compras</TabsTrigger>
                <TabsTrigger value="emprestimos">Empréstimos</TabsTrigger>
              </TabsList>
            </Tabs>
            <section className="panel list-panel customer-history-list">
              {tab === "resumo" && (
                <>
                  {history.installments.map((item) => (
                    <div className="history-row" key={item.id}>
                      <div>
                        <b>Parcela {item.installmentNumber}</b>
                        <small>Vencimento {dateBR(item.dueDate)} • {item.status === "paid" ? "Quitada" : "Em aberto"}</small>
                      </div>
                      <div className="history-values">
                        <strong>{money(item.paidAmount)}</strong>
                        <small>de {money(item.amount)}</small>
                      </div>
                      <span className={item.remainingAmount > 0 ? "payment-status warning" : "payment-status good"}>
                        {item.remainingAmount > 0 ? "Saldo " + money(item.remainingAmount) : "Quitada"}
                      </span>
                    </div>
                  ))}
                  {!history.installments.length && <Empty icon={ReceiptText} text="Este cliente ainda não possui parcelas." />}
                </>
              )}
              {tab === "pagamentos" && (
                <>
                  {history.payments.map((payment) => (
                    <div className="history-row" key={payment.paymentId}>
                      <div>
                        <b>{money(payment.paidAmount)} • Parcela {payment.installmentNumber}</b>
                        <small>{new Date(payment.paidAt).toLocaleDateString("pt-BR")} • {methodLabels[payment.paymentMethod] || payment.paymentMethod}</small>
                        {payment.notes && <small>{payment.notes}</small>}
                      </div>
                      <Button variant="outline" onClick={() => openReceipt(payment)}>
                        <ReceiptText /> Recibo
                      </Button>
                    </div>
                  ))}
                  {!history.payments.length && <Empty icon={ReceiptText} text="Nenhum pagamento registrado." />}
                </>
              )}
              {tab === "compras" && (
                <>
                  {history.purchases.map((purchase) => (
                    <div className="history-row" key={purchase.saleId}>
                      <div>
                        <b>Venda #{purchase.saleId}</b>
                        <small>{new Date(purchase.soldAt).toLocaleDateString("pt-BR")} • {purchase.description ? purchase.description + " • " : ""}{purchase.installments > 1 ? purchase.installments + " parcelas" : purchase.paymentMethod}</small>
                      </div>
                      <strong>{money(purchase.total)}</strong>
                    </div>
                  ))}
                  {!history.purchases.length && <Empty icon={CircleDollarSign} text="Nenhuma compra registrada." />}
                </>
              )}
              {tab === "emprestimos" && (
                <>
                  <div className="stats mini">
                    <article className="stat"><small>Total emprestado</small><strong>{money(history.summary.loanTotalBorrowed)}</strong></article>
                    <article className="stat"><small>Já pago</small><strong>{money(history.summary.loanPaidTotal)}</strong></article>
                    <article className="stat"><small>Falta pagar</small><strong>{money(history.summary.loanOpenTotal)}</strong></article>
                  </div>
                  {history.loans.map((loan) => (
                    <div className="history-row" key={loan.id}>
                      <div>
                        <b>Empréstimo #{loan.id} · {money(loan.totalAmount)}</b>
                        <small>{loan.interestRate}% de juros · {loan.installments} parcela(s) · {loan.status === "paid" ? "Quitado" : "Ativo"}</small><small>{loan.installmentsDetail.filter((i)=>Number(i.daysLate||0)>0).length} parcela(s) com atraso</small>
                      </div>
                      <strong>{money(loan.remainingAmount)}</strong>
                    </div>
                  ))}
                  {!history.loans.length && <Empty icon={Wallet} text="Nenhum empréstimo registrado." />}
                </>
              )}
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
function SalesView({
  data,
  open,
  scan,
  openManual,
}: {
  data: Data;
  open: () => void;
  scan: () => void;
  openManual: () => void;
}) {
  return (
    <>
      <PageTitle
        eyebrow="MOVIMENTO"
        title="Vendas"
        action={
          <div className="page-actions">
            <Button variant="outline" onClick={open}>
              <ShoppingBag /> Com produtos
            </Button>
            <Button variant="outline" onClick={openManual}>
              <Plus /> Venda avulsa
            </Button>
            <Button onClick={scan}>
              <Barcode /> Vender com câmera
            </Button>
          </div>
        }
      />
      <div className="stats mini">
        <article className="stat">
          <small>Total vendido</small>
          <strong>{money(data.dashboard.salesTotal)}</strong>
        </article>
        <article className="stat">
          <small>Já recebido</small>
          <strong>{money(data.dashboard.received)}</strong>
        </article>
        <article className="stat">
          <small>A receber</small>
          <strong>{money(data.dashboard.pending)}</strong>
        </article>
      </div>
      <section className="panel">
        <Empty
          icon={CircleDollarSign}
          text={
            data.dashboard.salesTotal
              ? "Resumo atualizado com suas vendas"
              : "Leia um código para registrar a primeira venda"
          }
        />
      </section>
    </>
  );
}
function ChargesView({
  charges,
  pay,
}: {
  charges: Charge[];
  pay: (
    id: number,
    details: { customerId: number; amount: number; paymentMethod: string; paidAt: string; notes?: string },
  ) => Promise<any>;
}) {
  const [tab, setTab] = useState("todas");
  const [selected, setSelected] = useState<Charge | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("dinheiro");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [confirmedTarget, setConfirmedTarget] = useState(false);
  const list = charges.filter((c) => tab === "todas" || c.status === tab);

  function openPayment(charge: Charge) {
    setSelected(charge);
    setAmount(charge.amount.toFixed(2).replace(".", ","));
    setPaymentMethod("dinheiro");
    setPaidAt(new Date().toISOString().slice(0, 10));
    setNotes("");
    setPaymentError("");
    setConfirmedTarget(false);
  }

  async function confirmPayment() {
    if (!selected) return;
    if (!confirmedTarget) {
      setPaymentError("Confirme o nome da cliente e a parcela antes de registrar o recebimento.");
      return;
    }
    setPaymentError("");
    const normalized = amount.includes(",")
      ? amount.replace(/\./g, "").replace(",", ".")
      : amount;
    const value = Number(normalized);
    if (!Number.isFinite(value) || value <= 0) {
      setPaymentError("Informe um valor recebido válido.");
      return;
    }
    if (value > selected.amount + 0.005) {
      setPaymentError("O valor recebido não pode ser maior que o saldo da parcela.");
      return;
    }
    setSavingPayment(true);
    try {
      await pay(selected.id, {
        customerId: selected.customerId,
        amount: value,
        paymentMethod,
        paidAt: new Date(paidAt + "T12:00:00").toISOString(),
        notes,
      });
      setSelected(null);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Não foi possível registrar o pagamento.");
    } finally {
      setSavingPayment(false);
    }
  }

  return (
    <>
      <PageTitle eyebrow="FINANCEIRO" title="Cobranças" />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="todas">Todas</TabsTrigger>
          <TabsTrigger value="overdue">Atrasadas</TabsTrigger>
          <TabsTrigger value="upcoming">Próximas</TabsTrigger>
        </TabsList>
      </Tabs>
      <section className="panel list-panel">
        {list.map((c) => (
          <div className="charge-full" key={c.id}>
            <ChargeRow c={c} />
            <div>
              <a
                className="whatsapp"
                href={whatsappLink(c)}
                target="_blank"
                rel="noreferrer"
              >
                <Send /> Lembrar no WhatsApp
              </a>
              <button
                type="button"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border bg-background px-3 text-sm font-medium shadow-xs hover:bg-accent hover:text-accent-foreground"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  openPayment(c);
                }}
              >
                <Check /> Recebido
              </button>
            </div>
          </div>
        ))}
        {!list.length && (
          <Empty icon={Bell} text="Nenhuma cobrança nesta lista" />
        )}
      </section>
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-dialog-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingPayment) setSelected(null);
          }}
        >
          <div className="w-full max-w-lg rounded-xl border bg-background p-6 shadow-xl">
            <div className="mb-5">
              <h2 id="payment-dialog-title" className="text-lg font-semibold">Registrar recebimento</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Confira com atenção antes de confirmar: este recebimento será lançado para <strong>{selected.customerName}</strong>, parcela <strong>{selected.installmentNumber}</strong>, vencimento <strong>{dateBR(selected.dueDate)}</strong>.
              </p>
              {selected.phone && <p className="mt-1 text-xs text-muted-foreground">WhatsApp: {selected.phone}</p>}
            </div>
            <div className="form-grid">
              <div className="field">
                <Label htmlFor="payment-amount">Valor recebido</Label>
                <Input
                  id="payment-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  autoFocus
                />
                <small>Saldo da parcela: {money(selected.amount)}</small>
              </div>
              <div className="field">
                <Label htmlFor="payment-method">Forma de pagamento</Label>
                <select
                  id="payment-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2"
                >
                  <option value="dinheiro">Dinheiro</option>
                  <option value="pix">PIX</option>
                  <option value="cartao">Cartão</option>
                  <option value="transferencia">Transferência</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
              <div className="field">
                <Label htmlFor="payment-date">Data em que recebeu</Label>
                <Input
                  id="payment-date"
                  type="date"
                  value={paidAt}
                  onChange={(e) => setPaidAt(e.target.value)}
                />
                <small>Você pode registrar um pagamento antecipado.</small>
              </div>
              <div className="field">
                <Label htmlFor="payment-notes">Observação (opcional)</Label>
                <Input
                  id="payment-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: pagamento antecipado"
                />
              </div>
              <label className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
                <input
                  type="checkbox"
                  checked={confirmedTarget}
                  onChange={(e) => {
                    setConfirmedTarget(e.target.checked);
                    if (e.target.checked) setPaymentError("");
                  }}
                  disabled={savingPayment}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>Confirmo que conferi a cliente, a parcela e o valor antes de registrar o pagamento.</span>
              </label>
              {paymentError && (
                <div className="payment-error" role="alert">
                  <AlertCircle /> {paymentError}
                </div>
              )}
            </div>
            <div className="dialog-actions mt-5">
              <Button type="button" variant="outline" onClick={() => setSelected(null)} disabled={savingPayment}>
                Cancelar
              </Button>
              <Button type="button" onClick={confirmPayment} disabled={savingPayment || !confirmedTarget}>
                {savingPayment ? <><Loader2 className="animate-spin" /> Registrando...</> : <><Check /> Confirmar recebimento</>}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
function ChargeRow({ c }: { c: Charge }) {
  return (
    <div className="charge-row">
      <span className={c.status === "overdue" ? "due late" : "due"}>
        {dateBR(c.dueDate)}
      </span>
      <div>
        <b>{c.customerName}</b>
        <small>
          Parcela {c.installmentNumber} •{" "}
          {c.status === "overdue" ? "Atrasada" : "A vencer"}
        </small>
      </div>
      <strong>{money(c.amount)}</strong>
    </div>
  );
}
function whatsappLink(c: Charge) {
  const phone = `55${c.phone.replace(/\D/g, "")}`;
  const msg = `Olá, ${c.customerName}! Tudo bem? 😊 Passando para lembrar que sua parcela de ${money(c.amount)} ${c.status === "overdue" ? "venceu" : "vence"} em ${new Intl.DateTimeFormat("pt-BR").format(new Date(`${c.dueDate}T12:00:00`))}. Se já realizou o pagamento, pode desconsiderar. Obrigada! Walquíria Maia`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
function PaymentReceiptDialog({
  receipt,
  close,
}: {
  receipt: PaymentReceipt | null;
  close: () => void;
}) {
  if (!receipt) return null;
  const currentReceipt = receipt;
  const paidDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(currentReceipt.paidAt));
  const dueDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(currentReceipt.dueDate + "T12:00:00"));
  const methodLabels: Record<string, string> = {
    dinheiro: "Dinheiro",
    pix: "PIX",
    cartao: "Cartão",
    transferencia: "Transferência",
    outro: "Outro",
  };
  const receiptCode = `WM-${String(currentReceipt.paymentId).padStart(6, "0")}`;
  const message = [
    "🧾 RECIBO DE PAGAMENTO — WM Vendas",
    `Recibo: ${receiptCode}`,
    `Cliente: ${currentReceipt.customerName}`,
    `Parcela: ${currentReceipt.installmentNumber}`,
    `Valor recebido: ${money(currentReceipt.paidAmount)}`,
    `Forma de pagamento: ${methodLabels[currentReceipt.paymentMethod] || currentReceipt.paymentMethod}`,
    `Vencimento original: ${dueDate}`,
    `Pagamento recebido em: ${paidDate}`,
    currentReceipt.remainingAmount > 0 ? `Saldo restante: ${money(currentReceipt.remainingAmount)}` : "Parcela quitada.",
    "Obrigada pela preferência! — WM Vendas",
  ].join("\n");
  const whatsapp = currentReceipt.customerPhone
    ? `https://wa.me/55${currentReceipt.customerPhone.replace(/\\D/g, "")}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  function printReceipt() {
    const win = window.open("", "_blank", "width=480,height=720");
    if (!win) return;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Recibo ${receiptCode}</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:420px;margin:auto;color:#222}h1{font-size:20px;margin-bottom:4px}.muted{color:#666;font-size:12px}.box{border:1px solid #ddd;border-radius:12px;padding:16px;margin-top:18px}.row{display:flex;justify-content:space-between;gap:18px;padding:8px 0;border-bottom:1px solid #eee}.row:last-child{border-bottom:0}.total{font-size:22px;font-weight:700}.footer{text-align:center;margin-top:22px;font-size:12px;color:#666}</style></head><body><h1>WM Vendas</h1><div class="muted">Recibo de pagamento • ${receiptCode}</div><div class="box"><div class="row"><span>Cliente</span><b>${currentReceipt.customerName}</b></div><div class="row"><span>Parcela</span><b>${currentReceipt.installmentNumber}</b></div><div class="row"><span>Vencimento original</span><b>${dueDate}</b></div><div class="row"><span>Pagamento</span><b>${paidDate}</b></div><div class="row"><span>Forma</span><b>${methodLabels[currentReceipt.paymentMethod] || currentReceipt.paymentMethod}</b></div><div class="row"><span>Valor recebido</span><b class="total">${money(currentReceipt.paidAmount)}</b></div>${currentReceipt.remainingAmount > 0 ? `<div class="row"><span>Saldo restante</span><b>${money(currentReceipt.remainingAmount)}</b></div>` : `<div class="row"><span>Status</span><b>PARCELA QUITADA</b></div>`}</div><div class="footer">Obrigada pela preferência!<br>WM Vendas</div><script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400)}</script></body></html>`);
    win.document.close();
  }

  async function shareReceipt() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Recibo ${receiptCode}`, text: message });
      } catch {}
    } else {
      window.open(whatsapp, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-receipt-title"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 id="payment-receipt-title" className="text-lg font-semibold">Pagamento registrado</h2>
            <p className="text-sm text-muted-foreground">Recibo {receiptCode} pronto para enviar.</p>
          </div>
          <button type="button" aria-label="Fechar" className="rounded-md p-2 hover:bg-accent" onClick={close}><X /></button>
        </div>
        <div className="p-5">
          <div className="panel receipt-card">
            <div className="receipt-heading">
              <ReceiptText />
              <div>
                <b>WM Vendas</b>
                <small>Recibo de pagamento</small>
              </div>
            </div>
            <div className="receipt-lines">
              <div><span>Cliente</span><b>{currentReceipt.customerName}</b></div>
              <div><span>Parcela</span><b>{currentReceipt.installmentNumber}</b></div>
              <div><span>Valor recebido</span><b>{money(currentReceipt.paidAmount)}</b></div>
              <div><span>Forma</span><b>{methodLabels[currentReceipt.paymentMethod] || currentReceipt.paymentMethod}</b></div>
              <div><span>Vencimento</span><b>{dueDate}</b></div>
              <div><span>Recebido em</span><b>{paidDate}</b></div>
              <div><span>Status</span><b>{currentReceipt.remainingAmount > 0 ? `Saldo ${money(currentReceipt.remainingAmount)}` : "Parcela quitada"}</b></div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-4">
          <button type="button" className="inline-flex h-9 items-center justify-center gap-2 rounded-md border bg-background px-3 text-sm font-medium shadow-xs hover:bg-accent" onClick={printReceipt}>
            <Download /> Imprimir / Salvar PDF
          </button>
          <a className="whatsapp" href={whatsapp} target="_blank" rel="noreferrer"><Send /> Enviar pelo WhatsApp</a>
          <button type="button" className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90" onClick={shareReceipt}>
            <Share /> Compartilhar
          </button>
        </div>
      </div>
    </div>
  )
}
function SupplierBillsView({
  bills,
  dashboard,
  open,
  pay,
}: {
  bills: SupplierBill[];
  dashboard: Dashboard;
  open: () => void;
  pay: (id: number) => void;
}) {
  const [tab, setTab] = useState("pending");
  const list = bills.filter(
    (b) =>
      tab === "all" ||
      (tab === "pending" && b.status !== "paid") ||
      (tab === "alert" && ["overdue", "today", "dueSoon"].includes(b.status)) ||
      b.status === tab,
  );
  async function enableAlerts() {
    if (typeof Notification !== "undefined")
      await Notification.requestPermission();
  }
  return (
    <>
      <PageTitle
        eyebrow="CONTAS A PAGAR"
        title="Boletos de fornecedores"
        action={
          <Button onClick={open}>
            <Plus /> Novo boleto
          </Button>
        }
      />
      <div className="stats mini">
        <article className="stat">
          <small>Total pendente</small>
          <strong>{money(dashboard.supplierPendingTotal)}</strong>
        </article>
        <article className="stat">
          <small>Vencem em até 3 dias</small>
          <strong>{dashboard.supplierDueSoonCount}</strong>
        </article>
        <article className="stat">
          <small>Vencidos</small>
          <strong>{dashboard.supplierOverdueCount}</strong>
        </article>
      </div>
      <div className="bill-toolbar">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="pending">Pendentes</TabsTrigger>
            <TabsTrigger value="alert">Avisos</TabsTrigger>
            <TabsTrigger value="paid">Pagos</TabsTrigger>
            <TabsTrigger value="all">Todos</TabsTrigger>
          </TabsList>
        </Tabs>
        {typeof Notification !== "undefined" &&
          Notification.permission !== "granted" && (
            <Button variant="outline" onClick={enableAlerts}>
              <Bell /> Ativar avisos
            </Button>
          )}
      </div>
      <section className="panel list-panel">
        {list.map((b) => (
          <div className="supplier-bill" key={b.id}>
            <span className={`due bill-${b.status}`}>{dateBR(b.dueDate)}</span>
            <div>
              <b>{b.supplierName}</b>
              <small>{b.description || "Boleto de fornecedor"}</small>
              <em>
                {b.status === "overdue"
                  ? "Vencido"
                  : b.status === "today"
                    ? "Vence hoje"
                    : b.status === "dueSoon"
                      ? `Vence em ${b.daysUntilDue} dia(s)`
                      : b.status === "paid"
                        ? "Pago"
                        : "A vencer"}
              </em>
              {b.barcodeLine && (
                <button
                  type="button"
                  className="copy-code"
                  onClick={() => navigator.clipboard.writeText(b.barcodeLine)}
                >
                  Copiar código do boleto
                </button>
              )}
            </div>
            <strong>{money(b.amount)}</strong>
            {b.status !== "paid" && (
              <Button variant="outline" onClick={() => pay(b.id)}>
                <Check /> Marcar pago
              </Button>
            )}
          </div>
        ))}
        {!list.length && (
          <Empty icon={ReceiptText} text="Nenhum boleto nesta lista" />
        )}
      </section>
    </>
  );
}
function FinanceView({
  api,
  notify,
  customers,
  charges,
  reloadData,
  openCustomerHistory,
}: {
  api: (action: string, payload?: Record<string, unknown>) => Promise<any>;
  notify: (message: string) => void;
  customers: Customer[];
  charges: Charge[];
  reloadData: () => Promise<void>;
  openCustomerHistory: (customer: Customer) => void;
}) {
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("visao");
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedLoanEdit, setSelectedLoanEdit] = useState<FinanceLoan | null>(null);
  const [selectedLoanInstallment, setSelectedLoanInstallment] = useState<{
    loan: FinanceLoan;
    installment: FinanceLoanInstallment;
  } | null>(null);
  const [loanPaymentAmount, setLoanPaymentAmount] = useState("");
  const [loanPaymentMethod, setLoanPaymentMethod] = useState("dinheiro");
  const [loanPaymentDate, setLoanPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [loanPaymentNotes, setLoanPaymentNotes] = useState("");
  const [loanPaymentConfirmed, setLoanPaymentConfirmed] = useState(false);
  const [loanPaymentError, setLoanPaymentError] = useState("");
  const [loanPaymentMode, setLoanPaymentMode] = useState<"normal" | "interest">("normal");
  const [loanPolicy, setLoanPolicy] = useState<NonNullable<FinanceReport["loanPolicy"]> | null>(null);
  const [showLoanPolicy, setShowLoanPolicy] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [selectedReceivable, setSelectedReceivable] = useState<Charge | null>(null);
  const [receivableAmount, setReceivableAmount] = useState("");
  const [receivableMethod, setReceivableMethod] = useState("dinheiro");
  const [receivableDate, setReceivableDate] = useState(new Date().toISOString().slice(0, 10));
  const [receivableNotes, setReceivableNotes] = useState("");
  const [receivableConfirmed, setReceivableConfirmed] = useState(false);
  const [receivableError, setReceivableError] = useState("");
  const [savingReceivable, setSavingReceivable] = useState(false);
  const [receivableFilter, setReceivableFilter] = useState<"all" | "overdue" | "today" | "upcoming">("all");
  const [receivableSearch, setReceivableSearch] = useState("");
  const [cashSearch, setCashSearch] = useState("");
  const [cashFilter, setCashFilter] = useState<"all" | "income" | "expense" | "pending">("all");
  const [cashPeriod, setCashPeriod] = useState<"all" | "today" | "7" | "30">("all");

  async function refresh() {
    setLoading(true);
    try {
      const finance = await api("finance_report");
      setReport(finance);
      setLoanPolicy(finance.loanPolicy || {
        graceDays: 0,
        latePenaltyRate: 0,
        lateInterestDailyRate: 0,
        lateInterestCompound: false,
        lateChargeCapRate: 100,
        reminderDays: [7,3,1,0],
      });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Não foi possível carregar o financeiro.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void refresh(); }, []);

  async function saveEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      await api("create_cash_entry", values);
      notify("Lançamento salvo no caixa.");
      setShowEntryForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function saveLoan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData(e.currentTarget);
      const rawPrincipal = String(form.get("principal") || "").trim();
      const principal = Number(
        rawPrincipal.includes(",")
          ? rawPrincipal.replace(/\./g, "").replace(",", ".")
          : rawPrincipal,
      );
      const interestRate = Number(String(form.get("interestRate") || "0").replace(",", "."));
      const installments = Number(form.get("installments") || "1");
      const customerId = Number(form.get("customerId") || "0");
      const values = {
        customerId,
        principal,
        interestRate,
        startDate: String(form.get("startDate") || ""),
        firstDueDate: String(form.get("firstDueDate") || ""),
        installments,
        frequency: String(form.get("frequency") || "unico"),
        notes: String(form.get("notes") || ""),
      };
      if (!Number.isInteger(customerId) || customerId < 1) throw new Error("Selecione a cliente.");
      if (!Number.isFinite(principal) || principal <= 0) throw new Error("Informe um valor de empréstimo válido.");
      if (!Number.isFinite(interestRate) || interestRate < 0) throw new Error("Informe uma taxa de juros válida.");
      if (!Number.isInteger(installments) || installments < 1 || installments > 120) throw new Error("Informe uma quantidade de parcelas válida.");
      await api("create_loan", values);
      notify("Empréstimo cadastrado e lançado no Caixa.");
      setShowLoanForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível cadastrar o empréstimo.");
    } finally {
      setSaving(false);
    }
  }

  async function saveLoanPolicy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const form = new FormData(e.currentTarget);
      const values = {
        graceDays: Number(form.get("graceDays") || 0),
        latePenaltyRate: Number(String(form.get("latePenaltyRate") || "0").replace(",", ".")),
        lateInterestDailyRate: Number(String(form.get("lateInterestDailyRate") || "0").replace(",", ".")),
        lateInterestCompound: form.get("lateInterestCompound") === "on",
        lateChargeCapRate: Number(String(form.get("lateChargeCapRate") || "100").replace(",", ".")),
        reminderDays: [7,3,1,0],
      };
      await api("update_loan_policy", values);
      setLoanPolicy({ ...values, reminderDays: [7,3,1,0] });
      setShowLoanPolicy(false);
      notify("Política de juros e atraso salva.");
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível salvar a política.");
    } finally {
      setSavingPolicy(false);
    }
  }

  function loanHasPayments(loan: FinanceLoan) {
    return loan.installmentsDetail.some((item) => (item.paidAmount || 0) > 0 || (item.interestPaid || 0) > 0);
  }

  function openLoanEdit(loan: FinanceLoan) {
    if (loanHasPayments(loan)) {
      notify("Este empréstimo já possui pagamentos e não pode ter seus dados estruturais alterados.");
      return;
    }
    setSelectedLoanEdit(loan);
  }

  async function saveLoanEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedLoanEdit) return;
    setSaving(true);
    try {
      const form = new FormData(e.currentTarget);
      const rawPrincipal = String(form.get("principal") || "").trim();
      const principal = Number(rawPrincipal.includes(",") ? rawPrincipal.replace(/\\./g, "").replace(",", ".") : rawPrincipal);
      const interestRate = Number(String(form.get("interestRate") || "0").replace(",", "."));
      const installments = Number(form.get("installments") || "1");
      const customerId = Number(form.get("customerId") || "0");
      const values = {
        loanId: selectedLoanEdit.id,
        customerId,
        principal,
        interestRate,
        startDate: String(form.get("startDate") || ""),
        firstDueDate: String(form.get("firstDueDate") || ""),
        installments,
        frequency: String(form.get("frequency") || "unico"),
        notes: String(form.get("notes") || ""),
      };
      if (!Number.isInteger(customerId) || customerId < 1) throw new Error("Selecione a cliente.");
      if (!Number.isFinite(principal) || principal <= 0) throw new Error("Informe um valor de empréstimo válido.");
      if (!Number.isFinite(interestRate) || interestRate < 0) throw new Error("Informe uma taxa de juros válida.");
      if (!Number.isInteger(installments) || installments < 1 || installments > 120) throw new Error("Informe uma quantidade de parcelas válida.");
      await api("update_loan", values);
      notify("Empréstimo atualizado com sucesso.");
      setSelectedLoanEdit(null);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível atualizar o empréstimo.");
    } finally {
      setSaving(false);
    }
  }

  async function cancelLoan(loan: FinanceLoan) {
    if (loanHasPayments(loan)) {
      notify("Este empréstimo já possui pagamentos e não pode ser cancelado automaticamente.");
      return;
    }
    const confirmed = window.confirm(
      `Cancelar o empréstimo #${loan.id} de ${loan.customerName}? O principal de ${money(loan.principal)} será estornado no Caixa. O registro permanecerá no histórico.`,
    );
    if (!confirmed) return;
    const reason = window.prompt("Motivo do cancelamento (opcional):", "Cadastro incorreto");
    setSaving(true);
    try {
      await api("cancel_loan", { loanId: loan.id, reason: reason || "" });
      notify("Empréstimo cancelado e estorno lançado no Caixa.");
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível cancelar o empréstimo.");
    } finally {
      setSaving(false);
    }
  }

  function openLoanPayment(loan: FinanceLoan, installment: FinanceLoanInstallment) {
    setSelectedLoanInstallment({ loan, installment });
    setLoanPaymentMode("normal");
    setLoanPaymentAmount((installment.totalDue ?? installment.remainingAmount).toFixed(2).replace(".", ","));
    setLoanPaymentMethod("dinheiro");
    setLoanPaymentDate(new Date().toISOString().slice(0, 10));
    setLoanPaymentNotes("");
    setLoanPaymentConfirmed(false);
    setLoanPaymentError("");
  }

  function openLoanInterestPayment(loan: FinanceLoan, installment: FinanceLoanInstallment) {
    const interestDue = (installment.remainingInterest ?? 0) + (installment.lateCharges ?? 0);
    setSelectedLoanInstallment({ loan, installment });
    setLoanPaymentMode("interest");
    setLoanPaymentAmount(Math.max(0, interestDue).toFixed(2).replace(".", ","));
    setLoanPaymentMethod("dinheiro");
    setLoanPaymentDate(new Date().toISOString().slice(0, 10));
    setLoanPaymentNotes("");
    setLoanPaymentConfirmed(false);
    setLoanPaymentError("");
  }

  function openReceivablePayment(charge: Charge) {
    setSelectedReceivable(charge);
    setReceivableAmount(charge.amount.toFixed(2).replace(".", ","));
    setReceivableMethod("dinheiro");
    setReceivableDate(new Date().toISOString().slice(0, 10));
    setReceivableNotes("");
    setReceivableConfirmed(false);
    setReceivableError("");
  }

  async function confirmReceivablePayment() {
    if (!selectedReceivable) return;
    if (!receivableConfirmed) {
      setReceivableError("Confirme a cliente, a parcela e o valor antes de registrar o pagamento.");
      return;
    }
    const normalized = receivableAmount.includes(",")
      ? receivableAmount.replace(/\./g, "").replace(",", ".")
      : receivableAmount;
    const amount = Number(normalized);
    if (!Number.isFinite(amount) || amount <= 0) {
      setReceivableError("Informe um valor recebido válido.");
      return;
    }
    if (amount > selectedReceivable.amount + 0.005) {
      setReceivableError("O valor recebido não pode ser maior que o saldo da parcela.");
      return;
    }
    setSavingReceivable(true);
    setReceivableError("");
    try {
      const result = await api("mark_paid", {
        id: selectedReceivable.id,
        customerId: selectedReceivable.customerId,
        amount,
        paymentMethod: receivableMethod,
        paidAt: new Date(receivableDate + "T12:00:00").toISOString(),
        notes: receivableNotes,
      });
      notify(result?.message || "Pagamento registrado com sucesso.");
      setSelectedReceivable(null);
      await reloadData();
      await refresh();
    } catch (err) {
      setReceivableError(err instanceof Error ? err.message : "Não foi possível registrar o pagamento.");
    } finally {
      setSavingReceivable(false);
    }
  }

  async function confirmLoanPayment() {
    if (!selectedLoanInstallment) return;
    if (!loanPaymentConfirmed) {
      setLoanPaymentError("Confirme a cliente e a parcela antes de registrar o pagamento.");
      return;
    }
    const normalized = loanPaymentAmount.includes(",")
      ? loanPaymentAmount.replace(/\./g, "").replace(",", ".")
      : loanPaymentAmount;
    const amount = Number(normalized);
    if (!Number.isFinite(amount) || amount <= 0) {
      setLoanPaymentError("Informe um valor recebido válido.");
      return;
    }
    const totalDue = selectedLoanInstallment.installment.totalDue ?? selectedLoanInstallment.installment.remainingAmount;
    const interestDue = (selectedLoanInstallment.installment.remainingInterest ?? 0) + (selectedLoanInstallment.installment.lateCharges ?? 0);
    const maxAmount = loanPaymentMode === "interest" ? interestDue : totalDue;
    if (amount > maxAmount + 0.005) {
      setLoanPaymentError(
        loanPaymentMode === "interest"
          ? "O recebimento somente de juros não pode ser maior que os juros/encargos pendentes."
          : "O pagamento não pode ser maior que o total devido da parcela.",
      );
      return;
    }
    setSaving(true);
    try {
      const action = loanPaymentMode === "interest" ? "record_loan_interest_payment" : "record_loan_payment";
      await api(action, {
        installmentId: selectedLoanInstallment.installment.id,
        customerId: selectedLoanInstallment.loan.customerId,
        amount,
        paymentMethod: loanPaymentMethod,
        paidAt: new Date(loanPaymentDate + "T12:00:00").toISOString(),
        notes: loanPaymentNotes,
      });
      notify(loanPaymentMode === "interest"
        ? "Juros recebidos. O principal continua em aberto."
        : "Pagamento do empréstimo registrado no Caixa.");
      setSelectedLoanInstallment(null);
      await refresh();
    } catch (err) {
      setLoanPaymentError(err instanceof Error ? err.message : "Não foi possível registrar o pagamento.");
    } finally {
      setSaving(false);
    }
  }

  const summary = report?.summary || {
    income: 0, expenses: 0, balance: 0, sales: 0, outstanding: 0,
    costOfGoods: 0, estimatedProfit: 0, loanOutstanding: 0,
    loanPrincipalActive: 0, loanPaymentsReceived: 0, loanOutflow: 0,
  };
  const loans = report?.loans || [];
  const loanOverdue = loans.reduce((sum, loan) =>
    sum + loan.installmentsDetail.filter((i) => i.remainingAmount > 0 && i.dueDate < new Date().toISOString().slice(0, 10)).length, 0);
  const loanDueSoon = loans.reduce((sum, loan) =>
    sum + loan.installmentsDetail.filter((i) => {
      if (i.remainingAmount <= 0) return false;
      const days = Math.ceil((new Date(i.dueDate + "T12:00:00").getTime() - Date.now()) / 86400000);
      return days >= 0 && days <= 3;
    }).length, 0);
  const todayBR = new Date().toISOString().slice(0, 10);
  const filteredReceivables = charges.filter((charge) => {
    const matchesSearch = !receivableSearch.trim() || `${charge.customerName} ${charge.phone}`.toLowerCase().includes(receivableSearch.trim().toLowerCase());
    if (!matchesSearch) return false;
    if (receivableFilter === "overdue") return charge.status === "overdue";
    if (receivableFilter === "today") return charge.dueDate === todayBR;
    if (receivableFilter === "upcoming") return charge.dueDate > todayBR && charge.dueDate <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return true;
  });
  const receivableDueSoon = (report?.entries || []).filter((e) => {
    if (e.kind !== "pending") return false;
    const days = Math.ceil((new Date(e.occurredAt).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 3;
  }).length;
  const filteredCashEntries = (report?.entries || []).filter((entry) => {
    const query = cashSearch.trim().toLowerCase();
    const matchesSearch = !query || `${entry.description} ${entry.category}`.toLowerCase().includes(query);
    const matchesType = cashFilter === "all" || entry.kind === cashFilter;
    const dateKey = new Date(entry.occurredAt).toLocaleDateString("en-CA");
    const todayKey = new Date().toLocaleDateString("en-CA");
    const todayTime = new Date(`${todayKey}T00:00:00`).getTime();
    const entryTime = new Date(`${dateKey}T00:00:00`).getTime();
    const periodDays = cashPeriod === "today" ? 0 : cashPeriod === "7" ? 6 : cashPeriod === "30" ? 29 : null;
    const matchesPeriod = periodDays === null || (entryTime >= todayTime - periodDays * 86400000 && entryTime <= todayTime);
    return matchesSearch && matchesType && matchesPeriod;
  });

  const methodLabels: Record<string, string> = {
    dinheiro: "Dinheiro", pix: "PIX", cartao: "Cartão",
    transferencia: "Transferência", outro: "Outro",
  };
  const loanFrequencyLabels: Record<string, string> = {
    unico: "Único", semanal: "Semanal", quinzenal: "Quinzenal", mensal: "Mensal",
  };

  return (
    <>
      <PageTitle
        eyebrow="GESTÃO FINANCEIRA"
        title="Financeiro WM Vendas"
        action={
          <div className="page-actions">
            {tab === "receber" && (
        <>
          <div className="stats mini">
            <article className="stat"><small>Em aberto</small><strong>{money(charges.reduce((sum, c) => sum + Math.max(0, c.amount), 0))}</strong><span>{charges.length} parcela(s)</span></article>
            <article className="stat"><small>Vencidas</small><strong>{charges.filter((c) => c.status === "overdue").length}</strong><span>precisam de cobrança</span></article>
            <article className="stat"><small>Próximas</small><strong>{charges.filter((c) => c.dueDate > todayBR).length}</strong><span>a vencer</span></article>
          </div>
          <section className="panel list-panel">
            <div className="panel-head">
              <div><small>CONTAS A RECEBER</small><h2>Parcelas de clientes</h2></div>
              <Button variant="outline" onClick={refresh} disabled={loading}>{loading ? <Loader2 className="spin" /> : "Atualizar"}</Button>
            </div>
            <div className="finance-receivable-filters">
              <Input value={receivableSearch} onChange={(e) => setReceivableSearch(e.target.value)} placeholder="Buscar cliente ou WhatsApp" aria-label="Buscar cliente ou WhatsApp" />
              <div className="finance-filter-pills">
                {([["all","Todas"],["overdue","Vencidas"],["today","Hoje"],["upcoming","Próximos 7 dias"]] as const).map(([value,label]) => (
                  <button type="button" className={receivableFilter === value ? "active" : ""} key={value} onClick={() => setReceivableFilter(value)}>{label}</button>
                ))}
              </div>
            </div>
            {filteredReceivables.map((charge) => (
              <article className="charge-full finance-receivable-card" key={charge.id}>
                <ChargeRow c={charge} />
                <div className="page-actions finance-receivable-actions">
                  {charge.phone && <a className="whatsapp" href={whatsappLink(charge)} target="_blank" rel="noreferrer"><Send /> Cobrar</a>}
                  <Button onClick={() => openReceivablePayment(charge)}><Check /> Registrar pagamento</Button>
                </div>
              </article>
            ))}
            {!filteredReceivables.length && <Empty icon={CircleDollarSign} text={charges.length ? "Nenhuma parcela encontrada com esses filtros" : "Nenhuma parcela em aberto"} />}
          </section>
        </>
      )}

      {tab === "emprestimos" && (
              <Button onClick={() => setShowLoanForm((v) => !v)}>
                <Plus /> {showLoanForm ? "Fechar" : "Novo empréstimo"}
              </Button>
            )}
            {tab === "movimentacoes" && (
              <Button onClick={() => setShowEntryForm((v) => !v)}>
                <Plus /> {showEntryForm ? "Fechar" : "Novo lançamento"}
              </Button>
            )}
          </div>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="finance-tabs-list">
          <TabsTrigger value="visao">Visão geral</TabsTrigger>
          <TabsTrigger value="receber">Contas a receber</TabsTrigger>
          <TabsTrigger value="emprestimos">Empréstimos</TabsTrigger>
          <TabsTrigger value="clientes">Clientes</TabsTrigger>
          <TabsTrigger value="movimentacoes">Movimentações</TabsTrigger>
          <TabsTrigger value="comprovantes">Comprovantes</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "visao" && (
        <>
          <div className="stats finance-stats">
            <article className="stat primary"><small>Vendas</small><strong>{money(summary.sales)}</strong><span>no período</span></article>
            <article className="stat"><small>Recebido</small><strong>{money(summary.income)}</strong><span>vendas e empréstimos</span></article>
            <article className="stat"><small>A receber</small><strong>{money(summary.outstanding + summary.loanOutstanding)}</strong><span>compras + empréstimos</span></article>
            <article className="stat"><small>Saldo do Caixa</small><strong>{money(summary.balance)}</strong><span>entradas menos saídas</span></article>
            <article className="stat"><small>Empréstimos ativos</small><strong>{money(summary.loanPrincipalActive)}</strong><span>principal emprestado</span></article>
            <article className="stat"><small>Lucro estimado</small><strong>{money(summary.estimatedProfit)}</strong><span>sem tratar empréstimo como lucro</span></article>
          </div>
          <div className="stats mini">
            <article className="stat"><small>Juros contratados</small><strong>{money(loans.reduce((s,l)=>s+l.interestAmount,0))}</strong></article>
            <article className="stat"><small>Recebido de empréstimos</small><strong>{money(summary.loanPaymentsReceived)}</strong></article>
            <article className="stat"><small>A vencer em 3 dias</small><strong>{loanDueSoon + receivableDueSoon}</strong></article>
            <article className="stat"><small>Em atraso</small><strong>{loanOverdue}</strong></article>
          </div>
          {(loanOverdue > 0 || loanDueSoon > 0) && (
            <section className="panel">
              <div className="panel-head"><div><small>ATENÇÃO</small><h2>Alertas financeiros</h2></div></div>
              {loanOverdue > 0 && <p className="customer-alert">🔴 {loanOverdue} parcela(s) de empréstimo em atraso.</p>}
              {loanDueSoon > 0 && <p className="customer-alert">🟠 {loanDueSoon} parcela(s) de empréstimo vencem nos próximos 3 dias.</p>}
            </section>
          )}
        </>
      )}

      {tab === "emprestimos" && (
        <>
          <section className="panel">
            <div className="panel-head">
              <div><small>POLÍTICA DE COBRANÇA</small><h2>Juros e regras de atraso</h2></div>
              <Button variant="outline" onClick={()=>setShowLoanPolicy((v)=>!v)}>{showLoanPolicy ? "Fechar" : "Configurar"}</Button>
            </div>
            <p className="text-sm text-muted-foreground">Defina carência, multa, juros por dia, limite dos encargos e se haverá capitalização. A política fica gravada no contrato de novos empréstimos.</p>
            {loanPolicy && (
              <div className="stats mini">
                <article className="stat"><small>Carência</small><strong>{loanPolicy.graceDays} dia(s)</strong></article>
                <article className="stat"><small>Multa</small><strong>{loanPolicy.latePenaltyRate}%</strong></article>
                <article className="stat"><small>Juros/dia</small><strong>{loanPolicy.lateInterestDailyRate}%</strong></article>
                <article className="stat"><small>Capitalização</small><strong>{loanPolicy.lateInterestCompound ? "Ativa" : "Simples"}</strong></article>
              </div>
            )}
            {showLoanPolicy && loanPolicy && (
              <form onSubmit={saveLoanPolicy} className="form finance-form mt-4">
                <div className="field"><Label>Carência após vencimento (dias)</Label><Input name="graceDays" type="number" min="0" max="365" defaultValue={loanPolicy.graceDays}/></div>
                <div className="field"><Label>Multa por atraso (%)</Label><Input name="latePenaltyRate" type="number" min="0" max="100" step="0.01" defaultValue={loanPolicy.latePenaltyRate}/></div>
                <div className="field"><Label>Juros por atraso (% ao dia)</Label><Input name="lateInterestDailyRate" type="number" min="0" max="10" step="0.001" defaultValue={loanPolicy.lateInterestDailyRate}/></div>
                <div className="field"><Label>Limite dos encargos (% da parcela)</Label><Input name="lateChargeCapRate" type="number" min="0" max="1000" step="0.01" defaultValue={loanPolicy.lateChargeCapRate}/></div>
                <label className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm full"><input type="checkbox" name="lateInterestCompound" defaultChecked={loanPolicy.lateInterestCompound} className="mt-0.5 h-4 w-4"/><span><b>Capitalizar juros (juro sobre juro)</b><small className="block text-muted-foreground mt-1">Ative somente quando essa forma de cobrança for juridicamente aplicável ao contrato. O padrão é juros simples.</small></span></label>
                <div className="dialog-actions full"><Button type="button" variant="outline" onClick={()=>setShowLoanPolicy(false)}>Cancelar</Button><Button type="submit" disabled={savingPolicy}>{savingPolicy ? <Loader2 className="spin"/> : <Check/>} Salvar política</Button></div>
              </form>
            )}
          </section>
          {selectedLoanEdit && (
            <section className="panel finance-form">
              <div className="panel-head">
                <div><small>EDITAR EMPRÉSTIMO #{selectedLoanEdit.id}</small><h2>Corrigir cadastro</h2></div>
                <Button type="button" variant="outline" onClick={() => setSelectedLoanEdit(null)}>Fechar</Button>
              </div>
              <p className="text-sm text-muted-foreground">Este empréstimo ainda não possui pagamentos. Você pode corrigir cliente, valor, juros, datas e parcelas com segurança.</p>
              <form key={selectedLoanEdit.id} onSubmit={saveLoanEdit} className="form">
                <div className="field">
                  <Label>Cliente</Label>
                  <Select name="customerId" defaultValue={String(selectedLoanEdit.customerId)} required>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{customers.map((c)=><SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="field"><Label>Valor emprestado</Label><Input name="principal" inputMode="decimal" defaultValue={selectedLoanEdit.principal.toFixed(2).replace(".", ",")} required /></div>
                <div className="field"><Label>Juros (%)</Label><Input name="interestRate" type="number" min="0" step="0.01" defaultValue={selectedLoanEdit.interestRate} required /></div>
                <div className="field"><Label>Data do empréstimo</Label><Input name="startDate" type="date" defaultValue={selectedLoanEdit.startDate} required /></div>
                <div className="field"><Label>Primeiro vencimento</Label><Input name="firstDueDate" type="date" defaultValue={selectedLoanEdit.dueDate} required /></div>
                <div className="field"><Label>Parcelas</Label><Input name="installments" type="number" min="1" max="120" defaultValue={selectedLoanEdit.installments} required /></div>
                <div className="field">
                  <Label>Periodicidade</Label>
                  <Select name="frequency" defaultValue={selectedLoanEdit.frequency}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unico">Único</SelectItem><SelectItem value="semanal">Semanal</SelectItem><SelectItem value="quinzenal">Quinzenal</SelectItem><SelectItem value="mensal">Mensal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="field full"><Label>Observação</Label><Input name="notes" defaultValue={selectedLoanEdit.notes} placeholder="Observação" /></div>
                <div className="dialog-actions full">
                  <Button type="button" variant="outline" onClick={() => setSelectedLoanEdit(null)}>Cancelar</Button>
                  <Button type="submit" disabled={saving}>{saving ? <Loader2 className="spin" /> : <Check />} Salvar alterações</Button>
                </div>
              </form>
            </section>
          )}
          {showLoanForm && (
            <section className="panel finance-form">
              <div className="panel-head"><div><small>NOVO EMPRÉSTIMO</small><h2>Registrar empréstimo</h2></div></div>
              <form onSubmit={saveLoan} className="form">
                <div className="field">
                  <Label>Cliente</Label>
                  <Select name="customerId" required>
                    <SelectTrigger><SelectValue placeholder="Selecione a cliente" /></SelectTrigger>
                    <SelectContent>{customers.map((c)=><SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="field">
                  <Label>Valor emprestado</Label>
                  <Input name="principal" inputMode="decimal" placeholder="0,00" required />
                </div>
                <div className="field">
                  <Label>Juros (%)</Label>
                  <Input name="interestRate" type="number" min="0" step="0.01" defaultValue="0" required />
                </div>
                <div className="field">
                  <Label>Data do empréstimo</Label>
                  <Input name="startDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required />
                </div>
                <div className="field">
                  <Label>Primeiro vencimento</Label>
                  <Input name="firstDueDate" type="date" defaultValue={new Date(Date.now()+30*86400000).toISOString().slice(0,10)} required />
                </div>
                <div className="field">
                  <Label>Parcelas</Label>
                  <Input name="installments" type="number" min="1" max="120" defaultValue="1" required />
                </div>
                <div className="field">
                  <Label>Periodicidade</Label>
                  <Select name="frequency" defaultValue="unico">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unico">Único</SelectItem>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="quinzenal">Quinzenal</SelectItem>
                      <SelectItem value="mensal">Mensal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="field full">
                  <Label>Observação</Label>
                  <Input name="notes" placeholder="Ex.: finalidade ou acordo combinado" />
                </div>
                <div className="dialog-actions full">
                  <Button type="button" variant="outline" onClick={()=>setShowLoanForm(false)}>Cancelar</Button>
                  <Button type="submit" disabled={saving}>{saving ? <Loader2 className="spin" /> : <Check />} Cadastrar empréstimo</Button>
                </div>
              </form>
            </section>
          )}
          <section className="panel">
            <div className="panel-head">
              <div><small>CARTEIRA DE EMPRÉSTIMOS</small><h2>{loans.length} empréstimo(s)</h2></div>
              <Button variant="outline" onClick={refresh} disabled={loading}>{loading ? <Loader2 className="spin" /> : "Atualizar"}</Button>
            </div>
            {loans.map((loan)=>(
              <article className="customer-card" key={loan.id}>
                <header>
                  <span className="avatar">{loan.customerName.slice(0,2).toUpperCase()}</span>
                  <div><b>{loan.customerName}</b><small>Empréstimo #{loan.id} • {loanFrequencyLabels[loan.frequency] || loan.frequency}</small></div>
                  <strong>{money(loan.remainingAmount)}</strong>
                </header>
                <div className="customer-metrics">
                  <div><small>Emprestado</small><b>{money(loan.principal)}</b></div>
                  <div><small>Juros</small><b>{loan.interestRate}% · {money(loan.interestAmount)}</b></div>
                  <div><small>Total</small><b>{money(loan.totalAmount)}</b></div>
                </div>
                <div className="customer-badges">
                  <span className={loan.status==="paid" ? "payment-status good" : loan.status==="cancelled" ? "payment-status" : "payment-status warning"}>{loan.status==="paid" ? "Quitado" : loan.status==="cancelled" ? "Cancelado" : "Ativo"}</span>
                  <span className="loyalty loyalty-prata">{loan.installments} parcela(s)</span>
                </div>
                <div className="page-actions">
                  {!loanHasPayments(loan) && loan.status === "active" && (
                    <>
                      <Button variant="outline" onClick={() => openLoanEdit(loan)}><Pencil /> Editar</Button>
                      <Button variant="outline" onClick={() => void cancelLoan(loan)} disabled={saving}><X /> Cancelar empréstimo</Button>
                    </>
                  )}
                </div>
                <div className="list-panel">
                  {loan.installmentsDetail.map((item)=>(
                    <div className="history-row" key={item.id}>
                      <div>
                        <b>Parcela {item.number} · {money(item.amount)}</b>
                        <small>Vencimento {dateBR(item.dueDate)} · {item.status==="paid" ? "Quitada" : "Saldo "+money(item.remainingAmount)}{(item.daysLate||0)>0 ? ` · ${item.daysLate} dia(s) de atraso` : ""}</small>{(item.lateCharges||0)>0 && <small className="text-amber-700">Encargos por atraso: {money(item.lateCharges||0)}</small>}
                      </div>
                      {loan.status === "active" && item.remainingAmount > 0 ? (
                        <div className="page-actions">
                          {loan.customerPhone && (
                            <a className="whatsapp" href={loanWhatsappLink(loan,item)} target="_blank" rel="noreferrer"><Send /> Cobrar</a>
                          )}
                          {((item.remainingInterest ?? 0) + (item.lateCharges ?? 0)) > 0 && (
                            <Button variant="outline" onClick={()=>openLoanInterestPayment(loan,item)}>
                              <CircleDollarSign /> Receber somente juros
                            </Button>
                          )}
                          <Button variant="outline" onClick={()=>openLoanPayment(loan,item)}><Check /> Registrar pagamento</Button>
                        </div>
                      ) : <span className="payment-status good">Quitada</span>}
                    </div>
                  ))}
                </div>
              </article>
            ))}
            {!loans.length && <Empty icon={Wallet} text="Nenhum empréstimo cadastrado" />}
          </section>
        </>
      )}

      {tab === "clientes" && (
        <section className="customer-grid">
          {customers.map((customer)=>(
            <article className="customer-card" key={customer.id}>
              <header>
                <span className="avatar">{customer.name.slice(0,2).toUpperCase()}</span>
                <div><b>{customer.name}</b><small>{customer.phone || "Sem telefone"}</small></div>
              </header>
              <div className="customer-metrics">
                <div><small>Total comprado</small><b>{money(customer.totalPurchased)}</b></div>
                <div><small>A receber</small><b>{money(customer.pendingBalance)}</b></div>
                <div><small>Em atraso</small><b>{customer.overdueCount}</b></div>
              </div>
              <Button variant="outline" onClick={()=>openCustomerHistory(customer)}><ReceiptText /> Histórico financeiro</Button>
            </article>
          ))}
          {!customers.length && <Empty icon={Users} text="Nenhuma cliente cadastrada" />}
        </section>
      )}

      {tab === "movimentacoes" && (
        <>
          {showEntryForm && (
            <section className="panel finance-form">
              <div className="panel-head"><div><small>NOVO LANÇAMENTO</small><h2>Registrar no caixa</h2></div></div>
              <form onSubmit={saveEntry} className="form">
                <div className="field"><Label>Tipo</Label><Select name="kind" defaultValue="expense"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="income">Entrada</SelectItem><SelectItem value="expense">Despesa</SelectItem></SelectContent></Select></div>
                <div className="field"><Label>Categoria</Label><Input name="category" placeholder="Ex.: transporte, embalagem" required /></div>
                <div className="field full"><Label>Descrição</Label><Input name="description" placeholder="O que entrou ou foi pago?" required /></div>
                <div className="field"><Label>Valor</Label><Input name="amount" type="number" min="0.01" step="0.01" placeholder="0,00" required /></div>
                <div className="field"><Label>Forma</Label><Select name="paymentMethod" defaultValue="pix"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pix">PIX</SelectItem><SelectItem value="cash">Dinheiro</SelectItem><SelectItem value="card">Cartão</SelectItem><SelectItem value="transfer">Transferência</SelectItem><SelectItem value="other">Outro</SelectItem></SelectContent></Select></div>
                <div className="field"><Label>Data</Label><Input name="occurredAt" type="date" defaultValue={new Date().toISOString().slice(0,10)} required /></div>
                <div className="dialog-actions full"><Button type="button" variant="outline" onClick={()=>setShowEntryForm(false)}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="spin" /> : <Check />} Salvar no caixa</Button></div>
              </form>
            </section>
          )}
          <section className="panel finance-list">
            <div className="panel-head"><div><small>MOVIMENTAÇÃO</small><h2>Caixa e lançamentos</h2></div><Button variant="outline" onClick={refresh} disabled={loading}>{loading ? <Loader2 className="spin" /> : "Atualizar"}</Button></div>
            <div className="finance-cash-filters">
              <Input value={cashSearch} onChange={(e) => setCashSearch(e.target.value)} placeholder="Buscar descrição ou categoria" aria-label="Buscar descrição ou categoria" />
              <div className="finance-filter-pills">
                {([["all","Todos"],["income","Entradas"],["expense","Despesas"],["pending","Pendentes"]] as const).map(([value,label]) => (
                  <button type="button" className={cashFilter === value ? "active" : ""} key={value} onClick={() => setCashFilter(value)}>{label}</button>
                ))}
              </div>
              <div className="finance-filter-pills">
                {([["all","Todo período"],["today","Hoje"],["7","7 dias"],["30","30 dias"]] as const).map(([value,label]) => (
                  <button type="button" className={cashPeriod === value ? "active" : ""} key={value} onClick={() => setCashPeriod(value)}>{label}</button>
                ))}
              </div>
            </div>
            <div className="finance-cash-summary">
              <span>{filteredCashEntries.length} lançamento(s) exibido(s)</span>
              <span>Entradas: <b>{money(filteredCashEntries.filter((e) => e.kind === "income").reduce((s,e) => s + Number(e.amount || 0), 0))}</b></span>
              <span>Despesas: <b>{money(filteredCashEntries.filter((e) => e.kind === "expense").reduce((s,e) => s + Number(e.amount || 0), 0))}</b></span>
            </div>
            {loading && !report ? <div className="center"><Loader2 className="spin" /> Carregando financeiro…</div> : filteredCashEntries.map((entry)=>(
              <article className="cash-entry" key={entry.id}>
                <span className={entry.kind==="income" ? "cash-in" : entry.kind==="pending" ? "cash-pending" : "cash-out"}>{entry.kind==="income" ? "+" : entry.kind==="pending" ? "…" : "−"}</span>
                <div><b>{entry.description}</b><small>{entry.category} · {entry.kind==="pending" ? "vence em " : ""}{new Date(entry.occurredAt).toLocaleDateString("pt-BR")}</small></div>
                <strong className={entry.kind==="income" ? "positive" : entry.kind==="pending" ? "pending-value" : "negative"}>{entry.kind==="income" ? "+ " : entry.kind==="expense" ? "− " : ""}{money(entry.amount)}</strong>
              </article>
            ))}
            {!loading && !filteredCashEntries.length && <Empty icon={Wallet} text={report?.entries?.length ? "Nenhuma movimentação corresponde aos filtros" : "Nenhuma movimentação neste período"} />}
          </section>
        </>
      )}

      {tab === "comprovantes" && (
        <section className="panel receipt-history">
          <div className="panel-head"><div><small>COMPROVANTES</small><h2>Pagamentos recebidos</h2></div><span>{report?.paymentReceipts?.length || 0} recebimento(s)</span></div>
          <div className="receipt-history-list">
            {report?.paymentReceipts?.map((payment)=>(
              <article className="receipt-history-card" key={payment.id}>
                <span className="receipt-history-icon"><ReceiptText /></span>
                <div className="receipt-history-info">
                  <b>{payment.customerName}</b>
                  <small>{payment.label} · {new Date(payment.paidAt).toLocaleString("pt-BR")}</small>
                  <span>{payment.installmentNumber ? `Parcela ${payment.installmentNumber}` : "Pagamento"} · {methodLabels[payment.paymentMethod] || payment.paymentMethod}</span>
                </div>
                <strong>{money(payment.amount)}</strong>
                {payment.customerPhone && (
                  <a className="receipt-resend" target="_blank" rel="noreferrer" href={loanOrSaleReceiptWhatsapp(payment)}>
                    <Share /> Reenviar
                  </a>
                )}
              </article>
            ))}
          </div>
          {!loading && !report?.paymentReceipts?.length && <Empty icon={ReceiptText} text="Nenhum pagamento recebido neste período" />}
        </section>
      )}

      {selectedReceivable && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border bg-background p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Registrar pagamento</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cliente: <strong>{selectedReceivable.customerName}</strong> · Parcela <strong>{selectedReceivable.installmentNumber}</strong> · vencimento <strong>{dateBR(selectedReceivable.dueDate)}</strong>
            </p>
            {selectedReceivable.phone && <p className="mt-1 text-xs text-muted-foreground">WhatsApp: {selectedReceivable.phone}</p>}
            <div className="mt-4 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span>Saldo da parcela</span>
                <strong className="text-base">{money(selectedReceivable.amount)}</strong>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">O vencimento original é preservado. A data abaixo registra quando o dinheiro realmente entrou.</p>
            </div>
            <div className="form-grid mt-5">
              <div className="field">
                <Label>Valor recebido</Label>
                <Input inputMode="decimal" value={receivableAmount} onChange={(e) => setReceivableAmount(e.target.value)} autoFocus />
              </div>
              <div className="field">
                <Label>Forma de pagamento</Label>
                <select value={receivableMethod} onChange={(e) => setReceivableMethod(e.target.value)} className="flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none">
                  <option value="dinheiro">Dinheiro</option>
                  <option value="pix">PIX</option>
                  <option value="cartao">Cartão</option>
                  <option value="transferencia">Transferência</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
              <div className="field">
                <Label>Data do recebimento</Label>
                <Input type="date" value={receivableDate} onChange={(e) => setReceivableDate(e.target.value)} />
              </div>
              <div className="field">
                <Label>Observação</Label>
                <Input value={receivableNotes} onChange={(e) => setReceivableNotes(e.target.value)} placeholder="Ex.: pagamento antecipado" />
              </div>
              <label className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm full">
                <input type="checkbox" checked={receivableConfirmed} onChange={(e) => { setReceivableConfirmed(e.target.checked); if (e.target.checked) setReceivableError(""); }} disabled={savingReceivable} className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Confirmei a cliente, a parcela e o valor antes de registrar o pagamento.</span>
              </label>
              {receivableError && <div className="payment-error" role="alert"><AlertCircle /> {receivableError}</div>}
            </div>
            <div className="dialog-actions mt-5">
              <Button variant="outline" onClick={() => setSelectedReceivable(null)} disabled={savingReceivable}>Cancelar</Button>
              <Button onClick={confirmReceivablePayment} disabled={savingReceivable || !receivableConfirmed}>
                {savingReceivable ? <><Loader2 className="animate-spin" /> Registrando...</> : <><Check /> Confirmar pagamento</>}
              </Button>
            </div>
          </div>
        </div>
      )}

      {selectedLoanInstallment && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border bg-background p-6 shadow-xl">
            <h2 className="text-lg font-semibold">
              {loanPaymentMode === "interest" ? "Receber somente juros" : "Registrar pagamento do empréstimo"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Cliente: <strong>{selectedLoanInstallment.loan.customerName}</strong> · parcela <strong>{selectedLoanInstallment.installment.number}</strong> · vencimento <strong>{dateBR(selectedLoanInstallment.installment.dueDate)}</strong></p>
            {loanPaymentMode === "interest" ? (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                <b>Pagamento somente de juros</b>
                <div className="mt-1">Juros contratuais restantes: <strong>{money(selectedLoanInstallment.installment.remainingInterest ?? 0)}</strong> · Encargos: <strong>{money(selectedLoanInstallment.installment.lateCharges ?? 0)}</strong></div>
                <div className="mt-1 font-semibold">Este recebimento não reduz o principal. O saldo principal continua em aberto.</div>
              </div>
            ) : null}
            {(selectedLoanInstallment.installment.daysLate||0)>0 && (
              <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-sm">
                <b>{selectedLoanInstallment.installment.daysLate} dia(s) de atraso</b> · Encargos {money(selectedLoanInstallment.installment.lateCharges||0)} · Total devido {money(selectedLoanInstallment.installment.totalDue||selectedLoanInstallment.installment.remainingAmount)}
              </div>
            )}
            <div className="form-grid mt-5">
              <div className="field"><Label>{loanPaymentMode === "interest" ? "Valor dos juros/encargos" : "Valor recebido"}</Label><Input inputMode="decimal" value={loanPaymentAmount} onChange={(e)=>setLoanPaymentAmount(e.target.value)} /><small>{loanPaymentMode === "interest" ? "Principal permanece: " + money(selectedLoanInstallment.installment.principalRemaining ?? 0) : "Saldo: " + money(selectedLoanInstallment.installment.remainingAmount)}</small></div>
              <div className="field"><Label>Forma</Label><select value={loanPaymentMethod} onChange={(e)=>setLoanPaymentMethod(e.target.value)} className="flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none"><option value="dinheiro">Dinheiro</option><option value="pix">PIX</option><option value="cartao">Cartão</option><option value="transferencia">Transferência</option><option value="outro">Outro</option></select></div>
              <div className="field"><Label>Data do recebimento</Label><Input type="date" value={loanPaymentDate} onChange={(e)=>setLoanPaymentDate(e.target.value)} /></div>
              <div className="field"><Label>Observação</Label><Input value={loanPaymentNotes} onChange={(e)=>setLoanPaymentNotes(e.target.value)} placeholder="Ex.: pagamento antecipado" /></div>
              <label className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm"><input type="checkbox" checked={loanPaymentConfirmed} onChange={(e)=>{setLoanPaymentConfirmed(e.target.checked);if(e.target.checked)setLoanPaymentError("");}} disabled={saving} className="mt-0.5 h-4 w-4 shrink-0" /><span>Confirmo que conferi a cliente, a parcela e o valor antes de registrar {loanPaymentMode === "interest" ? "somente os juros" : "o pagamento"}.</span></label>
              {loanPaymentError && <div className="payment-error" role="alert"><AlertCircle /> {loanPaymentError}</div>}
            </div>
            <div className="dialog-actions mt-5"><Button variant="outline" onClick={()=>setSelectedLoanInstallment(null)} disabled={saving}>Cancelar</Button><Button onClick={confirmLoanPayment} disabled={saving || !loanPaymentConfirmed}>{saving ? <Loader2 className="animate-spin" /> : <Check />} {loanPaymentMode === "interest" ? "Receber juros" : "Confirmar pagamento"}</Button></div>
          </div>
        </div>
      )}
    </>
  );
}

function loanWhatsappLink(loan: FinanceLoan, installment: FinanceLoanInstallment) {
  const phone = loan.customerPhone.replace(/\D/g, "");
  const target = phone ? `55${phone.replace(/^55/, "")}` : "";
  const msg = `Olá, ${loan.customerName}! Tudo bem? 😊 Passando para lembrar da parcela ${installment.number} do seu empréstimo no valor de ${money(installment.remainingAmount)}, com vencimento em ${new Intl.DateTimeFormat("pt-BR").format(new Date(installment.dueDate + "T12:00:00"))}. Se já realizou o pagamento, pode desconsiderar. WM Vendas`;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}
function loanOrSaleReceiptWhatsapp(payment: FinancePaymentReceipt) {
  const phone = payment.customerPhone.replace(/\D/g, "");
  const target = phone ? `55${phone.replace(/^55/, "")}` : "";
  const msg = [
    "🧾 COMPROVANTE — WM Vendas",
    `Cliente: ${payment.customerName}`,
    `Tipo: ${payment.label}`,
    payment.installmentNumber ? `Parcela: ${payment.installmentNumber}` : "",
    `Valor recebido: ${money(payment.amount)}`,
    `Forma: ${payment.paymentMethod}`,
    `Data: ${new Date(payment.paidAt).toLocaleString("pt-BR")}`,
    payment.remainingAmount > 0 ? `Saldo restante: ${money(payment.remainingAmount)}` : "Parcela quitada.",
    "Obrigada pela preferência! — WM Vendas",
  ].filter(Boolean).join("\n");
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}
function Empty({ icon: Icon, text }: { icon: any; text: string }) {
  return (
    <div className="empty">
      <Icon />
      <b>{text}</b>
      <span>Quando houver informações, elas aparecerão aqui.</span>
    </div>
  );
}

function ProductDialog({
  open,
  close,
  save,
  saving,
  scan,
  lookup,
  onExisting,
  product,
}: {
  open: boolean;
  close: () => void;
  save: any;
  saving: boolean;
  scan: () => void;
  lookup: (barcode: string) => Promise<any>;
  onExisting: (id: number) => void;
  product: Product | null;
}) {
  const [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [brand, setBrand] = useState("Rommanel"),
    [photo, setPhoto] = useState<File | null>(null),
    [preview, setPreview] = useState(""),
    [photo2, setPhoto2] = useState<File | null>(null),
    [preview2, setPreview2] = useState(""),
    [catalogImage, setCatalogImage] = useState(""),
    [removePhoto, setRemovePhoto] = useState(false),
    [removePhoto2, setRemovePhoto2] = useState(false),
    [looking, setLooking] = useState(false),
    [lookupNote, setLookupNote] = useState("");
  const cameraInput = useRef<HTMLInputElement>(null),
    galleryInput = useRef<HTMLInputElement>(null),
    cameraInput2 = useRef<HTMLInputElement>(null),
    galleryInput2 = useRef<HTMLInputElement>(null);
  async function findBarcode(value = code) {
    const clean = value.trim();
    if (clean.length < 4) return;
    setLooking(true);
    setLookupNote("");
    try {
      const result = await lookup(clean);
      if (!result.found) {
        setLookupNote(
          "Código novo. Complete os dados e ele será incluído no catálogo.",
        );
        return;
      }
      const found = result.product;
      if (result.registered && Number.isInteger(Number(found.id))) {
        onExisting(Number(found.id));
        return;
      }
      setName(found.name || "");
      setBrand(found.brand || "Outros");
      if (found.imageUrl && !product?.photoUrl) {
        setPreview(found.imageUrl);
        setCatalogImage(found.imageUrl);
      }
      setLookupNote(
        `Produto encontrado no catálogo: ${found.source || "WM Vendas"}.`,
      );
    } catch (e) {
      setLookupNote(
        e instanceof Error
          ? e.message
          : "Não foi possível consultar o catálogo.",
      );
    } finally {
      setLooking(false);
    }
  }
  useEffect(() => {
    if (open) {
      const scanned = sessionStorage.getItem("wm-scanned-code");
      const nextCode = scanned || product?.barcode || "";
      setCode(nextCode);
      setName(product?.name || "");
      setBrand(product?.brand || "Rommanel");
      if (scanned) sessionStorage.removeItem("wm-scanned-code");
      setPhoto(null);
      setPreview(product?.photoUrl || "");
      setPhoto2(null);
      setPreview2(product?.photoUrl2 || "");
      setCatalogImage("");
      setRemovePhoto(false);
      setRemovePhoto2(false);
      setLookupNote("");
      if (scanned) void findBarcode(scanned);
    }
  }, [open, product]);
  function choose(file?: File) {
    if (!file) return;
    setPhoto(file);
    setCatalogImage("");
    setRemovePhoto(false);
    const url = URL.createObjectURL(file);
    setPreview((old) => {
      if (old.startsWith("blob:")) URL.revokeObjectURL(old);
      return url;
    });
  }
  function remove() {
    if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview("");
    setCatalogImage("");
    setPhoto(null);
    setRemovePhoto(Boolean(product?.photoUrl));
  }
  function chooseSecond(file?: File) {
    if (!file) return;
    setPhoto2(file);
    setRemovePhoto2(false);
    const url = URL.createObjectURL(file);
    setPreview2((old) => {
      if (old.startsWith("blob:")) URL.revokeObjectURL(old);
      return url;
    });
  }
  function removeSecond() {
    if (preview2.startsWith("blob:")) URL.revokeObjectURL(preview2);
    setPreview2("");
    setPhoto2(null);
    setRemovePhoto2(Boolean(product?.photoUrl2));
  }
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: Record<string, unknown> = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    values.catalogImageUrl = catalogImage;
    if (photo) values.photo = await prepareProductPhoto(photo);
    if (photo2) values.photo2 = await prepareProductPhoto(photo2);
    if (product) {
      values.id = product.id;
      values.removePhoto = removePhoto;
      values.removePhoto2 = removePhoto2;
    }
    await save(product ? "update_product" : "create_product", values);
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="product-dialog">
        <DialogHeader>
          <DialogTitle>
            {product ? "Editar produto" : "Novo produto"}
          </DialogTitle>
          <DialogDescription>
            {product
              ? "Complete ou altere os dados. Produtos sem preço ficam somente no catálogo do vendedor."
              : "Cadastre agora o código, nome e imagem. Preços e estoque podem ser preenchidos quando a mercadoria chegar."}
          </DialogDescription>
        </DialogHeader>
        <form key={product?.id || "new"} onSubmit={send} className="form">
          <div className="field full">
            <Label>Foto do produto (opcional)</Label>
            <div className="photo-picker">
              {preview ? (
                <div className="photo-preview">
                  <img src={preview} alt="Prévia do produto" />
                  <button
                    type="button"
                    aria-label="Remover foto"
                    onClick={remove}
                  >
                    <X />
                  </button>
                </div>
              ) : (
                <div className="photo-placeholder">
                  <ImagePlus />
                  <span>A foto aparecerá no estoque</span>
                </div>
              )}
              <div className="photo-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => cameraInput.current?.click()}
                >
                  <Camera /> Tirar foto
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => galleryInput.current?.click()}
                >
                  <ImagePlus /> Galeria
                </Button>
              </div>
              <input
                ref={cameraInput}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => choose(e.target.files?.[0])}
              />
              <input
                ref={galleryInput}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </div>
          </div>
          <div className="field full">
            <Label>Segunda foto (opcional)</Label>
            <div className="photo-picker">
              {preview2 ? (
                <div className="photo-preview">
                  <img src={preview2} alt="Prévia da segunda foto" />
                  <button type="button" aria-label="Remover segunda foto" onClick={removeSecond}>
                    <X />
                  </button>
                </div>
              ) : (
                <div className="photo-placeholder">
                  <ImagePlus />
                  <span>Detalhe, verso ou outra vista do produto</span>
                </div>
              )}
              <div className="photo-actions">
                <Button type="button" variant="outline" onClick={() => cameraInput2.current?.click()}>
                  <Camera /> Tirar foto
                </Button>
                <Button type="button" variant="outline" onClick={() => galleryInput2.current?.click()}>
                  <ImagePlus /> Galeria
                </Button>
              </div>
              <input ref={cameraInput2} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => chooseSecond(e.target.files?.[0])} />
              <input ref={galleryInput2} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => chooseSecond(e.target.files?.[0])} />
            </div>
          </div>
          <div className="field full">
            <Label>Código de barras ou referência</Label>
            <div className="barcode-lookup">
              <Input
                name="barcode"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onBlur={() => void findBarcode()}
                required
                placeholder="Ex.: 5251210006"
              />
              <Button type="button" variant="outline" onClick={scan}>
                <Camera /> Ler
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={looking || code.trim().length < 4}
                onClick={() => void findBarcode()}
              >
                {looking ? <Loader2 className="spin" /> : <Search />} Buscar
              </Button>
            </div>
            {lookupNote && (
              <small
                className={
                  lookupNote.startsWith("Produto encontrado")
                    ? "lookup-found"
                    : "lookup-note"
                }
              >
                {lookupNote}
              </small>
            )}
          </div>
          <div className="field full">
            <Label>Nome do produto</Label>
            <Input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Ex.: Brinco infantil com cristal"
            />
          </div>
          <div className="field full">
            <Label>Marca ou categoria</Label>
            <Select name="brand" value={brand} onValueChange={setBrand}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Rommanel">Rommanel</SelectItem>
                <SelectItem value="Natura">Natura</SelectItem>
                <SelectItem value="O Boticário">O Boticário</SelectItem>
                <SelectItem value="Eudora">Eudora</SelectItem>
                <SelectItem value="Avon">Avon</SelectItem>
                <SelectItem value="Amaggod">Amaggod</SelectItem>
                <SelectItem value="Jequiti">Jequiti</SelectItem>
                <SelectItem value="Vestuário">Vestuário</SelectItem>
                <SelectItem value="Calçados">Calçados</SelectItem>
                <SelectItem value="Acessórios">Acessórios</SelectItem>
                <SelectItem value="Cosméticos">Cosméticos</SelectItem>
                <SelectItem value="Perfumaria">Perfumaria</SelectItem>
                <SelectItem value="Bolos">Bolos</SelectItem>
                <SelectItem value="Bolos no pote">Bolos no pote</SelectItem>
                <SelectItem value="Doces">Doces</SelectItem>
                <SelectItem value="Salgados">Salgados</SelectItem>
                <SelectItem value="Kits">Kits</SelectItem>
                <SelectItem value="Sobremesas">Sobremesas</SelectItem>
                <SelectItem value="Bebidas">Bebidas</SelectItem>
                <SelectItem value="Personalizados">Personalizados</SelectItem>
                <SelectItem value="Serviços">Serviços</SelectItem>
                <SelectItem value="Pacotes">Pacotes</SelectItem>
                <SelectItem value="Outros">Outros</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="field">
            <Label>Preço de custo (opcional)</Label>
            <Input
              name="costPrice"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="Preencher quando comprar"
              defaultValue={product?.costPrice || ""}
            />
          </div>
          <div className="field">
            <Label>Preço de venda (opcional)</Label>
            <Input
              name="salePrice"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="Definir depois"
              defaultValue={product?.salePrice || ""}
            />
          </div>
          <div className="field full">
            <Label>Quantidade em estoque (opcional)</Label>
            <Input
              name="stock"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="0"
              defaultValue={product?.stock || ""}
            />
            <small className="field-help">
              Sem preço ou estoque, o produto fica pré-cadastrado e não aparece
              na loja.
            </small>
          </div>
          <DialogActions close={close} saving={saving} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
function CustomerDialog({
  open,
  close,
  save,
  saving,
}: {
  open: boolean;
  close: () => void;
  save: any;
  saving: boolean;
}) {
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save("create_customer", Object.fromEntries(new FormData(e.currentTarget)));
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova cliente</DialogTitle>
          <DialogDescription>
            Guarde o contato para vendas e lembretes de cobrança.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="form">
          <div className="field full">
            <Label>Nome completo</Label>
            <Input name="name" required autoFocus />
          </div>
          <div className="field full">
            <Label>WhatsApp</Label>
            <Input name="phone" inputMode="tel" placeholder="(11) 99999-9999" />
          </div>
          <DialogActions close={close} saving={saving} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
function SupplierBillDialog({
  open,
  close,
  save,
  saving,
}: {
  open: boolean;
  close: () => void;
  save: any;
  saving: boolean;
}) {
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save(
      "create_supplier_bill",
      Object.fromEntries(new FormData(e.currentTarget)),
    );
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo boleto de fornecedor</DialogTitle>
          <DialogDescription>
            Cadastre o vencimento para receber o aviso com 3 dias de
            antecedência.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="form">
          <div className="field full">
            <Label>Fornecedor</Label>
            <Input
              name="supplierName"
              required
              autoFocus
              placeholder="Ex.: Rommanel"
            />
          </div>
          <div className="field full">
            <Label>Descrição</Label>
            <Input name="description" placeholder="Ex.: Pedido de setembro" />
          </div>
          <div className="field">
            <Label>Valor</Label>
            <Input
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              required
            />
          </div>
          <div className="field">
            <Label>Data de vencimento</Label>
            <Input name="dueDate" type="date" required />
          </div>
          <div className="field full">
            <Label>Linha digitável ou código (opcional)</Label>
            <Input
              name="barcodeLine"
              inputMode="numeric"
              placeholder="Cole ou digite o código do boleto"
            />
          </div>
          <DialogActions close={close} saving={saving} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
function buildInstallments(total: number, count: number, firstDate: string) {
  if (!firstDate || count < 1) return [];
  const source = new Date(`${firstDate}T12:00:00`),
    day = source.getDate();
  return Array.from({ length: count }, (_, index) => {
    const base = new Date(
      source.getFullYear(),
      source.getMonth() + index,
      1,
      12,
    );
    const lastDay = new Date(
      base.getFullYear(),
      base.getMonth() + 1,
      0,
    ).getDate();
    base.setDate(Math.min(day, lastDay));
    const regular = Math.round((total / count) * 100) / 100;
    const amount =
      index === count - 1
        ? Math.round((total - regular * (count - 1)) * 100) / 100
        : regular;
    return {
      number: index + 1,
      dueDate: `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`,
      amount,
    };
  });
}
function receiptHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"]/g, (char) =>
    char === "&"
      ? "&amp;"
      : char === "<"
        ? "&lt;"
        : char === ">"
          ? "&gt;"
          : "&quot;",
  );
}
function paymentLabel(value: string) {
  return (
    (
      {
        pix: "PIX",
        cash: "Dinheiro",
        card: "Cartão",
        credit: "Cartão de crédito",
        debit: "Cartão de débito",
        parcelado: "Parcelado",
        fiado: "A prazo",
      } as Record<string, string>
    )[value] ||
    value ||
    "Não informado"
  );
}
function financeReceiptText(receipt: SaleReceipt) {
  const lines = receipt.items
      .map(
        (item) => `${item.quantity}x ${item.name} — ${money(item.lineTotal)}`,
      )
      .join("\n"),
    dates = receipt.installmentDates
      .map(
        (item) =>
          `${item.number}ª parcela: ${money(item.amount)} - ${new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}`,
      )
      .join("\n");
  return `*WM Vendas — Comprovante*\n${new Date(receipt.soldAt).toLocaleString("pt-BR")}\nCliente: ${receipt.customerName || "Cliente avulso"}\nWhatsApp: ${receipt.customerPhone || "Não informado"}\n\n${lines}\n\nSubtotal: ${money(receipt.subtotal)}\nDesconto: ${money(receipt.discount)}\n*Total: ${money(receipt.total)}*\nPagamento: ${paymentLabel(receipt.paymentMethod)}${receipt.installments > 1 ? ` em ${receipt.installments}x` : ""}${dates ? `\n\n*Vencimentos*\n${dates}` : ""}\n\nObrigada pela preferência!\nWalquíria Maia`;
}
function openFinanceReceipt(receipt: SaleReceipt) {
  const popup = window.open("", "_blank");
  if (!popup) return false;
  const rows = receipt.items
      .map(
        (item) =>
          `<tr><td>${item.quantity}x ${receiptHtml(item.name)}</td><td>${money(item.unitPrice)}</td><td>${money(item.lineTotal)}</td></tr>`,
      )
      .join(""),
    schedule = receipt.installmentDates
      .map(
        (item) =>
          `<tr><td>${item.number}ª parcela</td><td>${new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}</td><td>${money(item.amount)}</td></tr>`,
      )
      .join("");
  popup.document.write(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comprovante ${receiptHtml(receipt.receiptCode)}</title><style>@page{size:A4;margin:12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}body{margin:0;color:#35242b;font:14px Arial,sans-serif}.paper{max-width:760px;margin:auto;border:1px solid #eadbe1;border-radius:18px;overflow:hidden}.head{padding:24px;background:linear-gradient(135deg,#7b2448,#9e5572);color:#fff}.head h1{margin:0;font:28px Georgia,serif}.head p{margin:5px 0 0}.body{padding:24px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:22px}.meta div{padding:11px;border-radius:10px;background:#fbf4f7}.meta b,.meta span{display:block}.meta span{margin-top:3px;color:#715c65}table{width:100%;border-collapse:collapse;margin:12px 0 22px}th,td{padding:10px 8px;border-bottom:1px solid #eadbe1;text-align:left}th:last-child,td:last-child{text-align:right}.totals{margin-left:auto;width:min(100%,330px)}.totals div{display:flex;justify-content:space-between;padding:6px}.grand{margin-top:6px!important;padding:12px!important;border-radius:10px;background:#f8eaf0;color:#7b2448;font-size:18px}.schedule{margin-top:24px}.foot{padding:18px 24px;background:#fff8fa;text-align:center;color:#715c65;font-size:12px}@media(max-width:560px){.meta{grid-template-columns:1fr}}@media print{.head,.meta div,.grand,.foot{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><main class="paper"><header class="head"><h1>WM Vendas</h1><p>Walquíria Maia - Comprovante de venda</p></header><section class="body"><div class="meta"><div><b>Cliente</b><span>${receiptHtml(receipt.customerName || "Cliente avulso")}</span></div><div><b>WhatsApp</b><span>${receiptHtml(receipt.customerPhone || "Não informado")}</span></div><div><b>Data</b><span>${new Date(receipt.soldAt).toLocaleString("pt-BR")}</span></div><div><b>Pagamento</b><span>${receiptHtml(paymentLabel(receipt.paymentMethod))}${receipt.installments > 1 ? ` - ${receipt.installments} parcelas` : ""}</span></div></div><h2>Produtos</h2><table><thead><tr><th>Produto</th><th>Preço unitário</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><div class="totals"><div><span>Subtotal</span><b>${money(receipt.subtotal)}</b></div><div><span>Desconto</span><b>${money(receipt.discount)}</b></div><div class="grand"><span>Total</span><b>${money(receipt.total)}</b></div></div>${schedule ? `<div class="schedule"><h2>Parcelas e vencimentos</h2><table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>${schedule}</tbody></table></div>` : ""}</section><footer class="foot">Estoque, vendas e cobranças na palma da mão.<br>Documento gerado pelo WM Vendas.</footer></main><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`,
  );
  popup.document.close();
  return true;
}
function SaleDialog({
  open,
  close,
  save,
  saving,
  data,
  initialProductId,
}: {
  open: boolean;
  close: () => void;
  save: any;
  saving: boolean;
  data: Data;
  initialProductId: string;
}) {
  const [productId, setProductId] = useState(""),
    [cart, setCart] = useState<{ productId: number; quantity: number }[]>([]),
    [payment, setPayment] = useState("pix"),
    [receipt, setReceipt] = useState<any>(null);
  const next = new Date();
  next.setDate(next.getDate() + 30);
  useEffect(() => {
    if (open) {
      setProductId(initialProductId);
      setCart(
        initialProductId
          ? [{ productId: Number(initialProductId), quantity: 1 }]
          : [],
      );
      setPayment("pix");
      setReceipt(null);
    }
  }, [open, initialProductId]);
  const selected = data.products.find((p) => String(p.id) === productId);
  const subtotal = cart.reduce((sum, item) => {
    const p = data.products.find((x) => x.id === item.productId);
    return sum + (p?.salePrice || 0) * item.quantity;
  }, 0);
  function add() {
    if (!selected) return;
    setCart((items) => {
      const found = items.find((i) => i.productId === selected.id);
      if (found)
        return items.map((i) =>
          i.productId === selected.id
            ? { ...i, quantity: Math.min(selected.stock, i.quantity + 1) }
            : i,
        );
      return [...items, { productId: selected.id, quantity: 1 }];
    });
    setProductId("");
  }
  function quantity(id: number, delta: number) {
    const product = data.products.find((p) => p.id === id);
    setCart((items) =>
      items.map((i) =>
        i.productId === id
          ? {
              ...i,
              quantity: Math.max(
                1,
                Math.min(product?.stock || 1, i.quantity + delta),
              ),
            }
          : i,
      ),
    );
  }
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cart.length) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const operationId = crypto.randomUUID(),
      installments =
        payment === "parcelado" ? Number(values.installments || 1) : 1,
      dueDate = String(values.dueDate || "");
    const j = await save("create_express_sale", {
      ...values,
      items: cart,
      operationId,
    });
    const customer = data.customers.find(
      (c) => String(c.id) === String(values.customerId || ""),
    );
    if (j.queued) {
      const items = cart.map((item) => {
          const p = data.products.find((x) => x.id === item.productId)!;
          return {
            name: p.name,
            quantity: item.quantity,
            unitPrice: p.salePrice,
            lineTotal: p.salePrice * item.quantity,
          };
        }),
        total = subtotal - Number(values.discount || 0);
      setReceipt({
        offline: true,
        receiptCode: operationId,
        customerName: customer?.name || "Cliente avulso",
        customerPhone: customer?.phone || "",
        items,
        subtotal,
        total,
        discount: Number(values.discount || 0),
        paymentMethod: payment,
        installments,
        installmentDates:
          payment === "parcelado"
            ? buildInstallments(total, installments, dueDate)
            : [],
        soldAt: new Date().toISOString(),
      });
    } else
      setReceipt({
        ...j.receipt,
        installmentDates:
          payment === "parcelado"
            ? buildInstallments(Number(j.receipt.total), installments, dueDate)
            : [],
      });
  }
  function receiptText() {
    if (!receipt) return "";
    const lines = (receipt.items || [])
        .map((i: any) => `${i.quantity}x ${i.name} — ${money(i.lineTotal)}`)
        .join("\n"),
      dates = (receipt.installmentDates || [])
        .map(
          (item: any) =>
            `${item.number}ª parcela: ${money(item.amount)} - ${new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}`,
        )
        .join("\n");
    return `*WM Vendas — Comprovante*\n${new Date(receipt.soldAt).toLocaleString("pt-BR")}\nCliente: ${receipt.customerName || "Cliente avulso"}\nWhatsApp: ${receipt.customerPhone || "Não informado"}\n\n${lines}\n\nSubtotal: ${money(receipt.subtotal)}\nDesconto: ${money(receipt.discount)}\n*Total: ${money(receipt.total)}*\nPagamento: ${receipt.paymentMethod}${receipt.paymentMethod === "parcelado" ? ` em ${receipt.installments}x` : ""}${dates ? `\n\n*Vencimentos*\n${dates}` : ""}\n\nObrigada pela preferência!\nWalquíria Maia`;
  }
  function printReceipt() {
    if (!receipt) return;
    const popup = window.open("", "_blank");
    if (!popup) return;
    const itemRows = (receipt.items || [])
        .map(
          (item: any) =>
            `<tr><td>${item.quantity}x ${receiptHtml(item.name)}</td><td>${money(item.unitPrice)}</td><td>${money(item.lineTotal)}</td></tr>`,
        )
        .join(""),
      installmentRows = (receipt.installmentDates || [])
        .map(
          (item: any) =>
            `<tr><td>${item.number}ª parcela</td><td>${new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}</td><td>${money(item.amount)}</td></tr>`,
        )
        .join("");
    popup.document.write(
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comprovante WM Vendas</title><style>@page{size:A4;margin:12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}html,body{background:#fff!important}body{margin:0;color:#35242b;font:14px Arial,sans-serif}.paper{max-width:760px;margin:auto;border:1px solid #eadbe1;border-radius:18px;overflow:hidden}.head{padding:24px;background:linear-gradient(135deg,#7b2448,#9e5572);color:#fff}.head h1{margin:0;font:28px Georgia,serif}.head p{margin:5px 0 0}.body{padding:24px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:22px}.meta div{padding:11px;border-radius:10px;background:#fbf4f7}.meta b,.meta span{display:block}.meta span{margin-top:3px;color:#715c65}table{width:100%;border-collapse:collapse;margin:12px 0 22px}th,td{padding:10px 8px;border-bottom:1px solid #eadbe1;text-align:left}th:last-child,td:last-child{text-align:right}.totals{margin-left:auto;width:min(100%,330px)}.totals div{display:flex;justify-content:space-between;padding:6px}.totals .grand{margin-top:6px;padding:12px;border-radius:10px;background:#f8eaf0;color:#7b2448;font-size:18px;font-weight:bold}.schedule{margin-top:24px}.foot{padding:18px 24px;background:#fff8fa;text-align:center;color:#715c65;font-size:12px}@media print{html,body{width:210mm;min-height:297mm}.paper{border:1px solid #eadbe1;box-shadow:none}.head,.meta div,.totals .grand,.foot{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><main class="paper"><header class="head"><h1>WM Vendas</h1><p>Walquíria Maia - Comprovante de venda</p></header><section class="body"><div class="meta"><div><b>Cliente</b><span>${receiptHtml(receipt.customerName || "Cliente avulso")}</span></div><div><b>WhatsApp</b><span>${receiptHtml(receipt.customerPhone || "Não informado")}</span></div><div><b>Data</b><span>${new Date(receipt.soldAt).toLocaleString("pt-BR")}</span></div><div><b>Pagamento</b><span>${receiptHtml(receipt.paymentMethod)}${receipt.paymentMethod === "parcelado" ? ` - ${receipt.installments} parcelas` : ""}</span></div></div><h2>Produtos</h2><table><thead><tr><th>Produto</th><th>Preço unitário</th><th>Total</th></tr></thead><tbody>${itemRows}</tbody></table><div class="totals"><div><span>Subtotal</span><b>${money(receipt.subtotal)}</b></div><div><span>Desconto</span><b>${money(receipt.discount)}</b></div><div class="grand"><span>Total</span><b>${money(receipt.total)}</b></div></div>${installmentRows ? `<div class="schedule"><h2>Parcelas e vencimentos</h2><table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>${installmentRows}</tbody></table></div>` : ""}</section><footer class="foot">Estoque, vendas e cobranças na palma da mão.<br>Documento gerado pelo WM Vendas.</footer></main><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`,
    );
    popup.document.close();
  }
  if (receipt)
    return (
      <Dialog open={open} onOpenChange={(v) => !v && close()}>
        <DialogContent className="express-sale-dialog">
          <div className="sale-success">
            <span>
              <Check />
            </span>
            <small>
              {receipt.offline ? "SALVA NO CELULAR" : "VENDA CONCLUÍDA"}
            </small>
            <h2>{money(receipt.total)}</h2>
            <p>
              {receipt.offline
                ? "Aguardando internet para confirmar e baixar o estoque."
                : "Estoque atualizado e venda registrada com segurança."}
            </p>
            <div className="receipt-customer">
              <b>{receipt.customerName || "Cliente avulso"}</b>
              <small>{receipt.customerPhone || "WhatsApp não informado"}</small>
            </div>
            <div className="receipt-lines">
              {(receipt.items || []).map((i: any, index: number) => (
                <div key={index}>
                  <span>
                    {i.quantity}x {i.name}
                  </span>
                  <b>{money(i.lineTotal)}</b>
                </div>
              ))}
            </div>
            {receipt.installmentDates?.length > 0 && (
              <div className="receipt-installments">
                <b>Parcelas e vencimentos</b>
                {receipt.installmentDates.map((item: any) => (
                  <div key={item.number}>
                    <span>
                      {item.number}ª -{" "}
                      {new Date(`${item.dueDate}T12:00:00`).toLocaleDateString(
                        "pt-BR",
                      )}
                    </span>
                    <strong>{money(item.amount)}</strong>
                  </div>
                ))}
              </div>
            )}
            <Button className="receipt-pdf" onClick={printReceipt}>
              <ReceiptText /> Gerar PDF / Imprimir
            </Button>
            {!receipt.offline && (
              <a
                className="receipt-whatsapp"
                href={`https://wa.me/?text=${encodeURIComponent(receiptText())}`}
                target="_blank"
                rel="noreferrer"
              >
                <Share /> Enviar comprovante
              </a>
            )}
            <Button variant="outline" onClick={close}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="express-sale-dialog">
        <DialogHeader>
          <DialogTitle>Venda Expressa</DialogTitle>
          <DialogDescription>
            Leia o primeiro código ou monte a cesta com vários produtos.
          </DialogDescription>
        </DialogHeader>
        {!data.products.length ? (
          <div className="modal-empty">
            <ShoppingBag />
            Cadastre um produto antes da primeira venda.
            <Button onClick={close}>Entendi</Button>
          </div>
        ) : (
          <form onSubmit={send} className="express-sale-form">
            <div className="express-picker">
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha outro produto" />
                </SelectTrigger>
                <SelectContent>
                  {data.products
                    .filter((p) => p.stock > 0 && p.salePrice > 0)
                    .map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} — {money(p.salePrice)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button type="button" onClick={add} disabled={!selected}>
                <Plus /> Adicionar
              </Button>
            </div>
            <section className="express-cart">
              {cart.map((item) => {
                const p = data.products.find((x) => x.id === item.productId);
                if (!p) return null;
                return (
                  <article key={item.productId}>
                    {p.photoUrl ? (
                      <img src={p.photoUrl} alt="" />
                    ) : (
                      <span className="express-thumb">
                        <ShoppingBag />
                      </span>
                    )}
                    <div>
                      <b>{p.name}</b>
                      <small>
                        {money(p.salePrice)} · {p.stock} disponíveis
                      </small>
                    </div>
                    <div className="express-qty">
                      <button type="button" onClick={() => quantity(p.id, -1)}>
                        −
                      </button>
                      <strong>{item.quantity}</strong>
                      <button type="button" onClick={() => quantity(p.id, 1)}>
                        +
                      </button>
                    </div>
                    <strong>{money(p.salePrice * item.quantity)}</strong>
                    <button
                      type="button"
                      className="express-remove"
                      aria-label="Remover produto"
                      onClick={() =>
                        setCart((items) =>
                          items.filter((i) => i.productId !== p.id),
                        )
                      }
                    >
                      <X />
                    </button>
                  </article>
                );
              })}
              {!cart.length && (
                <div className="express-empty">
                  <ShoppingBag />
                  <span>Adicione o primeiro produto à venda</span>
                </div>
              )}
            </section>
            <div className="express-total">
              <span>Subtotal</span>
              <strong>{money(subtotal)}</strong>
            </div>
            <div className="form">
              <div className="field full">
                <Label>Cliente</Label>
                <Select name="customerId">
                  <SelectTrigger>
                    <SelectValue placeholder="Cliente avulso" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.customers.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <Label>Pagamento</Label>
                <Select
                  name="paymentMethod"
                  value={payment}
                  onValueChange={setPayment}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pix">PIX</SelectItem>
                    <SelectItem value="dinheiro">Dinheiro</SelectItem>
                    <SelectItem value="cartao">Cartão</SelectItem>
                    <SelectItem value="parcelado">Parcelado / Fiado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <Label>Desconto (R$)</Label>
                <Input
                  name="discount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={subtotal}
                  step="0.01"
                  defaultValue="0"
                />
              </div>
              {payment === "parcelado" && (
                <>
                  <div className="field">
                    <Label>Parcelas</Label>
                    <Input
                      name="installments"
                      type="number"
                      min="1"
                      max="12"
                      defaultValue="2"
                    />
                  </div>
                  <div className="field">
                    <Label>Primeiro vencimento</Label>
                    <Input
                      name="dueDate"
                      type="date"
                      defaultValue={next.toISOString().slice(0, 10)}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="dialog-actions">
              <Button type="button" variant="ghost" onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving || !cart.length}>
                {saving ? <Loader2 className="spin" /> : <CircleDollarSign />}{" "}
                Concluir {money(subtotal)}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
function ManualSaleDialog({
  open, close, save, saving, customers,
}: {
  open: boolean; close: () => void;
  save: (action: string, payload: Record<string, unknown>) => Promise<any>;
  saving: boolean; customers: Customer[];
}) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Belem" }).format(new Date());
  const [customerId, setCustomerId] = useState("");
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState("");
  const [soldAt, setSoldAt] = useState(today);
  const [firstDueDate, setFirstDueDate] = useState(today);
  const [count, setCount] = useState("2");
  const [frequency, setFrequency] = useState("monthly");
  const [paymentMethod, setPaymentMethod] = useState("dinheiro");
  const [paidDates, setPaidDates] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setCustomerId(""); setDescription(""); setTotal(""); setSoldAt(today);
    setFirstDueDate(today); setCount("2"); setFrequency("monthly"); setPaymentMethod("dinheiro");
    setPaidDates([]); setError("");
  }, [open]);
  const totalValue = Number(total.replace(/\./g, "").replace(",", "."));
  const cents = Number.isFinite(totalValue) ? Math.round(totalValue * 100) : 0;
  const installmentsCount = Math.max(1, Math.min(12, Number(count) || 1));
  function dueDate(index: number) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDueDate)) return "";
    const [year, month, day] = firstDueDate.split("-").map(Number);
    if (frequency !== "monthly") {
      const date = new Date(Date.UTC(year, month - 1, day + index * Number(frequency)));
      return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
    }
    const date = new Date(Date.UTC(year, month - 1 + index, 1));
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(Math.min(day, last)).padStart(2, "0")].join("-");
  }
  const base = Math.floor(cents / installmentsCount);
  const schedule = Array.from({ length: installmentsCount }, (_, index) => ({
    dueDate: dueDate(index),
    amount: (index === installmentsCount - 1 ? cents - base * (installmentsCount - 1) : base) / 100,
    paidAt: paidDates[index] || null,
  }));
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!customerId) return setError("Selecione a cliente.");
    if (!description.trim()) return setError("Informe a descrição da venda.");
    if (!Number.isFinite(totalValue) || totalValue <= 0) return setError("Informe um valor total válido.");
    if (!soldAt || !firstDueDate || schedule.some((item) => !item.dueDate || item.amount <= 0)) return setError("Revise as datas e os valores das parcelas.");
    if (schedule.some((item) => item.paidAt && item.paidAt < soldAt)) return setError("O pagamento não pode ser anterior à venda.");
    try {
      await save("create_manual_sale", {
        customerId: Number(customerId), description: description.trim(),
        total: totalValue, soldAt, paymentMethod, installments: schedule,
        operationId: crypto.randomUUID(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível registrar a venda.");
    }
  }
  return (
    <Dialog open={open} onOpenChange={(value) => !value && close()}>
      <DialogContent className="express-sale-dialog">
        <DialogHeader>
          <DialogTitle>Venda avulsa</DialogTitle>
          <DialogDescription>Registre uma venda sem produto cadastrado e sem movimentar o estoque. Informe a data original e marque os recebimentos que já aconteceram.</DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="form">
          <div className="field full">
            <Label>Cliente</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger><SelectValue placeholder="Selecione a cliente" /></SelectTrigger>
              <SelectContent>{customers.map((customer) => <SelectItem key={customer.id} value={String(customer.id)}>{customer.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="field full">
            <Label>Descrição da venda</Label>
            <Input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={160} placeholder="Ex.: Compra de roupas, encomenda, serviço..." />
          </div>
          <div className="field">
            <Label>Valor total (R$)</Label>
            <Input value={total} onChange={(event) => setTotal(event.target.value)} inputMode="decimal" placeholder="0,00" />
          </div>
          <div className="field">
            <Label>Data original da venda</Label>
            <Input type="date" value={soldAt} onChange={(event) => setSoldAt(event.target.value)} />
          </div>
          <div className="field">
            <Label>Quantidade de parcelas</Label>
            <Select value={count} onValueChange={(value) => { setCount(value); setPaidDates((dates) => dates.slice(0, Number(value))); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Array.from({ length: 12 }, (_, index) => <SelectItem key={index + 1} value={String(index + 1)}>{index + 1}x</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="field">
            <Label>Primeiro vencimento</Label>
            <Input type="date" value={firstDueDate} onChange={(event) => setFirstDueDate(event.target.value)} />
          </div>
          <div className="field">
            <Label>Intervalo entre parcelas</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Mensal</SelectItem>
                <SelectItem value="15">A cada 15 dias</SelectItem>
                <SelectItem value="7">A cada 7 dias</SelectItem>
                <SelectItem value="30">A cada 30 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="field full">
            <Label>Forma de recebimento</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
                <SelectItem value="pix">PIX</SelectItem>
                <SelectItem value="cartao">Cartão</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="field full">
            <Label>Parcelas e pagamentos já realizados</Label>
            <div className="space-y-2 rounded-lg border p-3">
              {schedule.map((item, index) => (
                <div key={index} className="grid grid-cols-[1fr_auto] items-center gap-2 border-b pb-2 last:border-0 last:pb-0">
                  <div>
                    <b>{index + 1}ª parcela · {money(item.amount)}</b>
                    <small className="block text-muted-foreground">Vencimento: {item.dueDate ? new Date(item.dueDate + "T12:00:00").toLocaleDateString("pt-BR") : "Defina a data"}</small>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={!!paidDates[index]} onChange={(event) => setPaidDates((dates) => { const next = [...dates]; next[index] = event.target.checked ? today : ""; return next; })} />
                    Recebida
                  </label>
                  {paidDates[index] && <div className="col-span-2 grid grid-cols-[auto_1fr] items-center gap-2"><Label>Data do recebimento</Label><Input type="date" value={paidDates[index]} onChange={(event) => setPaidDates((dates) => { const next = [...dates]; next[index] = event.target.value; return next; })} /></div>}
                </div>
              ))}
            </div>
            <small className="text-muted-foreground">Marque somente as parcelas já pagas. Os recebimentos serão lançados no Caixa nas datas informadas.</small>
          </div>
          {error && <p className="field full text-sm text-red-600">{error}</p>}
          <div className="field full rounded-lg bg-muted/50 p-3">
            <div className="flex justify-between"><span>Total da venda</span><b>{money(Math.max(0, cents) / 100)}</b></div>
            <div className="flex justify-between"><span>Já recebido</span><b>{money(schedule.filter((item) => item.paidAt).reduce((sum, item) => sum + item.amount, 0))}</b></div>
            <div className="flex justify-between"><span>Saldo a receber</span><b>{money(schedule.filter((item) => !item.paidAt).reduce((sum, item) => sum + item.amount, 0))}</b></div>
          </div>
          <div className="dialog-actions">
            <Button type="button" variant="ghost" onClick={close}>Cancelar</Button>
            <Button type="submit" disabled={saving || !customers.length || !totalValue || totalValue <= 0}>{saving ? <Loader2 className="spin" /> : <CircleDollarSign />} Registrar venda</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogActions({
  close,
  saving,
}: {
  close: () => void;
  saving: boolean;
}) {
  return (
    <div className="dialog-actions">
      <Button type="button" variant="ghost" onClick={close}>
        Cancelar
      </Button>
      <Button type="submit" disabled={saving}>
        {saving && <Loader2 className="spin" />} Salvar
      </Button>
    </div>
  );
}
function ScannerDialog({
  open,
  close,
  onCode,
  purpose = "register",
}: {
  open: boolean;
  close: () => void;
  onCode: (c: string) => void;
  purpose?: "register" | "sale";
}) {
  const video = useRef<HTMLVideoElement>(null),
    handled = useRef(false);
  const [message, setMessage] = useState(
      purpose === "sale"
        ? "Aponte para o código do produto"
        : "Aponte para o código de barras",
    ),
    [manualCode, setManualCode] = useState("");
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    handled.current = false;
    setMessage(
      purpose === "sale"
        ? "Aponte para o código de barras ou QR Code"
        : "Aponte para o código de barras ou QR Code",
    );
    if (open) {
      navigator.mediaDevices
        ?.getUserMedia({ video: { facingMode: "environment" } })
        .then(async (s) => {
          stream = s;
          if (video.current) {
            video.current.srcObject = s;
            await video.current.play();
          }
          const Detector = (window as any).BarcodeDetector;
          if (!Detector) {
            setMessage(
              "Leitura automática indisponível neste aparelho. Digite o código manualmente.",
            );
            return;
          }
          const detector = new Detector({
            formats: [
              "qr_code",
              "ean_13",
              "ean_8",
              "code_128",
              "code_39",
              "itf",
            ],
          });
          timer = window.setInterval(async () => {
            if (!handled.current && video.current?.readyState === 4) {
              const found = await detector
                .detect(video.current)
                .catch(() => []);
              if (found[0]?.rawValue) {
                handled.current = true;
                onCode(found[0].rawValue);
              }
            }
          }, 400);
        })
        .catch(() => setMessage("Permita o uso da câmera para ler o código."));
    }
    return () => {
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, onCode, purpose]);
  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="scanner">
        <DialogHeader>
          <DialogTitle>
            {purpose === "sale" ? "Vender com câmera" : "Escanear produto"}
          </DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        <div className="camera">
          <video ref={video} muted playsInline />
          <span></span>
          <Barcode />
        </div>
        <div className="scanner-manual">
          <Input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            inputMode="numeric"
            placeholder="Ou digite o código"
          />
          <Button
            type="button"
            disabled={!manualCode.trim()}
            onClick={() => onCode(manualCode.trim())}
          >
            Buscar
          </Button>
        </div>
        <Button variant="outline" onClick={close}>
          <X /> Fechar câmera
        </Button>
      </DialogContent>
    </Dialog>
  );
}