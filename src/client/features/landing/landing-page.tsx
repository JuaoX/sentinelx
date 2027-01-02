import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  CirclePause,
  Clock3,
  Eye,
  Globe,
  History,
  Info,
  LockKeyhole,
  ShieldAlert,
  Timer,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { CornerAccents, Crosshair, SectionLabel } from "@/client/components/frame";
import { GithubIcon } from "@/client/components/icons/github-icon";
import { CountUp, Reveal } from "@/client/components/motion";
import { PublicLayout } from "@/client/components/public-layout";
import { StatusBadge } from "@/client/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { useMe } from "@/client/features/auth/queries";
import {
  DEMO_MONITORS,
  DEMO_REFERENCE_LABEL,
  type DemoMonitor,
} from "@/client/features/demo/demo-data";
import { cn } from "@/client/lib/utils";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  span: string;
  visual: "check" | "incident" | "discord" | "history" | "status" | "security";
}

const FEATURES: Feature[] = [
  {
    icon: Timer,
    title: "Verificação a cada 5 minutos",
    description:
      "Cada site é testado a cada 5 minutos, com timeout de 10 segundos e até 3 redirecionamentos. No ar é só resposta final HTTP 200 a 299.",
    span: "lg:col-span-2",
    visual: "check",
  },
  {
    icon: ShieldAlert,
    title: "Incidentes sem alarme falso",
    description:
      "Um incidente só abre depois de 2 falhas seguidas. Na primeira verificação bem-sucedida, ele é fechado automaticamente.",
    span: "lg:col-span-1",
    visual: "incident",
  },
  {
    icon: BellRing,
    title: "Alertas no Discord",
    description:
      "Receba uma mensagem no webhook do seu servidor quando o site cair e outro aviso quando ele voltar ao normal.",
    span: "lg:col-span-1",
    visual: "discord",
  },
  {
    icon: History,
    title: "Histórico que conta a história",
    description:
      "Disponibilidade de 24 horas, 7 dias e 30 dias, gráfico de tempo de resposta e a linha do tempo de cada incidente.",
    span: "lg:col-span-2",
    visual: "history",
  },
  {
    icon: Globe,
    title: "Página pública de status",
    description:
      "Compartilhe um link com clientes e equipe mostrando, em tempo real, se seus serviços estão no ar.",
    span: "lg:col-span-1",
    visual: "status",
  },
  {
    icon: LockKeyhole,
    title: "Seguro desde a primeira linha",
    description:
      "Login apenas com GitHub, sessão em cookie HttpOnly, proteção contra SSRF nas verificações e limites de uso no servidor.",
    span: "lg:col-span-2",
    visual: "security",
  },
];

const STEPS = [
  {
    number: "1",
    title: "Entre com GitHub",
    description:
      "Um clique, sem formulário e sem senha. Usamos apenas seu perfil público para identificar sua conta e descartamos o token na hora.",
  },
  {
    number: "2",
    title: "Cadastre seus sites",
    description:
      "Adicione até 5 endereços. Verificamos cada um a cada 5 minutos e mostramos o que está no ar, fora do ar ou pausado.",
  },
  {
    number: "3",
    title: "Receba o aviso no Discord",
    description:
      "Depois de duas falhas seguidas, um incidente é aberto e o alerta chega no seu webhook. Quando o site volta, você também é avisado.",
  },
];

const FAQ_ITEMS = [
  {
    question: "Quanto custa usar o SentinelX?",
    answer:
      "Nada. O plano gratuito permite até 5 monitores por conta. O projeto foi desenhado para caber no nível gratuito da Cloudflare, sem cartão de crédito.",
  },
  {
    question: "O que conta como “no ar”?",
    answer:
      "Uma resposta HTTP final entre 200 e 299, recebida em até 10 segundos, seguindo no máximo 3 redirecionamentos. Qualquer outra resposta (4xx, 5xx, timeout ou erro de rede) conta como falha.",
  },
  {
    question: "Quando um incidente é aberto e fechado?",
    answer:
      "O incidente abre após 2 falhas seguidas e fecha na primeira verificação bem-sucedida. Se o monitor estiver pausado, nada é verificado e o tempo de pausa não entra na disponibilidade; ao retomar, um incidente aberto só fecha com um sucesso.",
  },
  {
    question: "Meus dados ficam seguros?",
    answer:
      "O login é feito pelo GitHub e nunca guardamos seu token. A sessão fica em um cookie HttpOnly e Secure, os endereços cadastrados passam por proteção contra SSRF antes de qualquer verificação e os webhooks são criptografados no banco.",
  },
];

const ROTATING_WORDS = ["antes.", "primeiro.", "na hora."] as const;

const MOCK_MONITORS = [
  { name: "Site institucional", host: "www.exemplo.com.br", status: "No ar", detail: "182 ms" },
  { name: "Loja online", host: "loja.exemplo.com.br", status: "Fora do ar", detail: "HTTP 503" },
  { name: "Blog", host: "blog.exemplo.com.br", status: "Pausado", detail: "-" },
] as const;

const MOCK_BARS = [
  42, 48, 40, 52, 44, 58, 46, 50, 42, 48, 62, 45, 41, 50, 96, 74, 55, 47, 43, 49, 45, 41, 47, 44,
];

const STATS = [
  {
    value: 5,
    suffix: " min",
    label: "Entre verificações",
    icon: Timer,
    detail: "Timeout de 10 s e até 3 redirecionamentos.",
  },
  {
    value: 2,
    label: "Falhas para abrir incidente",
    icon: ShieldAlert,
    detail: "Sem alarme falso na primeira oscilação.",
  },
  {
    value: 3,
    label: "Janelas de disponibilidade",
    icon: History,
    detail: "24 horas, 7 dias e 30 dias com gráfico.",
  },
  {
    value: 0,
    prefix: "R$ ",
    label: "Custo mensal",
    icon: Wallet,
    detail: "Cabe no plano gratuito da Cloudflare.",
  },
] as const;

function LoginCta({ size = "lg", className }: { size?: "default" | "lg"; className?: string }) {
  return (
    <Button asChild size={size} className={className}>
      <a href="/api/auth/github">
        <GithubIcon className="size-4" />
        Entrar com GitHub
      </a>
    </Button>
  );
}

function HeroPreview() {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const rotateX = useTransform(scrollYProgress, [0, 0.55], reduceMotion ? [0, 0] : [14, 3]);
  const translateY = useTransform(scrollYProgress, [0, 0.55], reduceMotion ? [0, 0] : [26, 0]);

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-2xl" aria-hidden="true">
      <div className="bg-primary/10 pointer-events-none absolute -inset-8 -z-10 blur-3xl" />

      <motion.div
        style={{ rotateX, y: translateY, transformPerspective: 1400 }}
        className="relative will-change-transform"
      >
        <div className="dark bg-background text-foreground relative border border-white/10 p-2 shadow-2xl shadow-black/30 sm:p-3">
          <CornerAccents accent />
          <span className="border-primary absolute -top-px -left-px size-6 border-t-2 border-l-2" />
          <span className="border-primary absolute -right-px -bottom-px size-6 border-r-2 border-b-2" />

          <div className="border-border flex items-center justify-between gap-3 border-b px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="size-2 bg-red-400/80" />
              <span className="size-2 bg-amber-400/80" />
              <span className="bg-primary size-2" />
            </div>
            <span className="text-muted-foreground font-mono text-[0.625rem] tracking-[0.16em] uppercase">
              Sentinela / painel: exemplo
            </span>
            <span className="bg-primary/15 text-primary border-primary/30 border px-1.5 py-0.5 font-mono text-[0.5625rem] font-bold tracking-widest uppercase">
              ao vivo
            </span>
          </div>

          <div className="grid gap-3 p-3 sm:grid-cols-[1.15fr_0.85fr] sm:p-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold tracking-tight">Seus monitores</p>
                  <p className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Visão geral · dados fictícios
                  </p>
                </div>
                <span className="border-border text-muted-foreground border px-2 py-1 font-mono text-[0.625rem] tracking-wider uppercase">
                  3 monitores
                </span>
              </div>

              <ul className="space-y-2">
                {MOCK_MONITORS.map((monitor) => {
                  const tone =
                    monitor.status === "No ar"
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : monitor.status === "Fora do ar"
                        ? "border-red-500/40 bg-red-500/10 text-red-300"
                        : "border-white/15 bg-white/5 text-zinc-400";
                  return (
                    <li
                      key={monitor.name}
                      className="border-border bg-card/60 flex items-center justify-between gap-3 border px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[0.8125rem] font-semibold">{monitor.name}</p>
                        <p className="text-muted-foreground truncate font-mono text-[0.625rem]">
                          {monitor.host}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={cn(
                            "border px-1.5 py-0.5 font-mono text-[0.5625rem] font-bold tracking-wider uppercase",
                            tone,
                          )}
                        >
                          {monitor.status}
                        </span>
                        <span className="text-muted-foreground font-mono text-[0.5625rem]">
                          {monitor.detail}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <div className="border-border bg-card/60 flex-1 border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Disponibilidade 24 h
                  </p>
                  <span className="text-primary font-mono text-[0.6875rem] font-bold">99,9%</span>
                </div>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">98,7%</p>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {[
                    { label: "24 h", value: "98,7%" },
                    { label: "7 d", value: "99,4%" },
                    { label: "30 d", value: "99,1%" },
                  ].map((item) => (
                    <div key={item.label} className="border-border bg-background/60 border p-2">
                      <p className="text-muted-foreground font-mono text-[0.5625rem] tracking-wider uppercase">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-border bg-card/60 border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Tempo de resposta
                  </p>
                  <span className="text-muted-foreground font-mono text-[0.5625rem] uppercase">
                    últimos 30 min
                  </span>
                </div>
                <div className="mt-3 flex h-16 items-end gap-1">
                  {MOCK_BARS.map((height, index) => (
                    <span
                      key={index}
                      style={{ height: `${height}%` }}
                      className={cn(
                        "flex-1",
                        index >= 14 && index <= 15 ? "bg-red-500/80" : "bg-primary/55",
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="dark border-border bg-card/95 text-foreground absolute -bottom-6 -left-2 hidden items-center gap-3 border px-4 py-3 shadow-xl backdrop-blur sm:flex lg:-left-8">
          <span className="bg-primary/15 text-primary grid size-9 place-items-center border border-primary/30">
            <BellRing className="size-4" />
          </span>
          <div>
            <p className="font-mono text-[0.6875rem] font-bold tracking-wider uppercase">
              Aviso enviado no Discord
            </p>
            <p className="text-muted-foreground font-mono text-[0.625rem]">
              Loja online ficou fora do ar
            </p>
          </div>
        </div>

        <div className="dark border-border bg-card/95 text-foreground absolute -top-5 -right-2 hidden items-center gap-2 border px-3 py-2 shadow-xl backdrop-blur md:flex lg:-right-6">
          <CircleAlert className="size-3.5 text-red-400" />
          <span className="font-mono text-[0.625rem] font-bold tracking-wider uppercase">
            Incidente aberto após 2 falhas
          </span>
        </div>
      </motion.div>
    </div>
  );
}

function Hero({
  user,
  loginAlert,
  onDismissAlert,
}: {
  user: { login: string } | null;
  loginAlert: {
    variant: "destructive" | "warning";
    title: string;
    description: string;
  } | null;
  onDismissAlert: () => void;
}) {
  const [wordIndex, setWordIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    const interval = window.setInterval(() => {
      setWordIndex((previous) => (previous + 1) % ROTATING_WORDS.length);
    }, 2800);
    return () => window.clearInterval(interval);
  }, [reduceMotion]);

  const parent = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.08 },
    },
  };
  const item = {
    hidden: { opacity: 0, y: 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.85, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  return (
    <section className="relative isolate overflow-hidden pt-10 pb-24 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dot-grid absolute inset-0 opacity-70" />
        <div className="hero-glow absolute top-[18%] left-1/2 h-[420px] w-[720px] max-w-[130vw] -translate-x-1/2 -translate-y-1/2 blur-2xl" />
        <div className="bg-border absolute right-0 bottom-24 left-0 hidden h-px lg:block" />
        <div className="bg-border absolute top-0 bottom-0 left-8 hidden w-px lg:block" />
        <div className="bg-border absolute top-0 right-8 bottom-0 hidden w-px lg:block" />
        <Crosshair className="bottom-24 left-8 hidden -translate-x-1/2 translate-y-1/2 lg:block" />
        <Crosshair className="right-8 bottom-24 hidden translate-x-1/2 translate-y-1/2 lg:block" />
        <div className="border-border/70 absolute top-1/2 -left-48 hidden size-[520px] -translate-y-1/2 rounded-full border lg:block">
          <div className="border-border/60 absolute inset-16 rounded-full border border-dashed" />
          <div className="border-border/50 absolute inset-32 rounded-full border" />
        </div>
      </div>

      <div className="shell">
        {loginAlert ? (
          <Alert variant={loginAlert.variant} className="mb-10">
            <CircleAlert aria-hidden="true" />
            <div className="col-start-2 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <AlertTitle>{loginAlert.title}</AlertTitle>
                <AlertDescription>{loginAlert.description}</AlertDescription>
              </div>
              <button
                type="button"
                onClick={onDismissAlert}
                aria-label="Fechar aviso"
                className="-mt-1 -mr-1 grid size-9 shrink-0 cursor-pointer place-items-center transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-white/10"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </Alert>
        ) : null}

        <motion.div
          className="mx-auto flex max-w-4xl flex-col items-center text-center"
          variants={parent}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={item}>
            <h1 className="font-heading text-[clamp(2.7rem,8vw,5.9rem)] leading-[0.92] font-medium tracking-[-0.045em] text-balance">
              <span className="block">Seu site caiu?</span>
              <span className="mt-1 block">Você descobre</span>
              <span className="block">
                <span className="relative inline-grid justify-items-center align-baseline">
                  {ROTATING_WORDS.map((word) => (
                    <span
                      key={word}
                      aria-hidden="true"
                      className="invisible col-start-1 row-start-1 whitespace-nowrap"
                    >
                      {word}
                    </span>
                  ))}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={reduceMotion ? ROTATING_WORDS[0] : ROTATING_WORDS[wordIndex]}
                      className="text-primary col-start-1 row-start-1 inline-block whitespace-nowrap"
                      initial={
                        reduceMotion ? false : { opacity: 0, y: "0.35em", filter: "blur(4px)" }
                      }
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={
                        reduceMotion ? undefined : { opacity: 0, y: "-0.35em", filter: "blur(4px)" }
                      }
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {reduceMotion ? ROTATING_WORDS[0] : ROTATING_WORDS[wordIndex]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </span>
            </h1>
          </motion.div>

          <motion.p
            variants={item}
            className="text-muted-foreground mt-7 max-w-2xl font-mono text-sm leading-relaxed text-pretty sm:text-base"
          >
            O SentinelX verifica seus sites a cada 5 minutos, registra cada queda e avisa no
            Discord. Simples assim: sem cartão de crédito e sem instalar nada.
          </motion.p>

          <motion.div
            variants={item}
            className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center"
          >
            {user ? (
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link to="/app">
                  Abrir painel
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <LoginCta className="w-full sm:w-auto" />
            )}
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              <Link to="/#demonstracao">
                <Eye aria-hidden="true" />
                Ver demonstração
              </Link>
            </Button>
          </motion.div>

          <motion.ul
            variants={item}
            className="text-muted-foreground mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[0.6875rem] tracking-wider uppercase"
          >
            <li className="flex items-center gap-1.5">
              <Check className="text-primary size-3.5" aria-hidden="true" />
              Plano gratuito
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="text-primary size-3.5" aria-hidden="true" />
              Até 5 monitores
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="text-primary size-3.5" aria-hidden="true" />
              Alertas no Discord
            </li>
          </motion.ul>
        </motion.div>

        <motion.div
          className="mt-16 sm:mt-20"
          initial={reduceMotion ? false : { opacity: 0, y: 34 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
        >
          <HeroPreview />
        </motion.div>
      </div>
    </section>
  );
}

function StatsSection() {
  return (
    <section id="telemetria" className="relative scroll-mt-24 border-y py-20 md:py-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-border absolute top-0 bottom-0 left-8 hidden w-px lg:block" />
        <div className="bg-border absolute top-0 right-8 bottom-0 hidden w-px lg:block" />
      </div>

      <div className="shell">
        <Reveal className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <SectionLabel>Telemetria</SectionLabel>
          <h2 className="font-heading mt-5 text-4xl leading-[1.02] font-medium tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.75rem]">
            Tudo o que importa para saber se <span className="text-primary">está no ar</span>
          </h2>
          <p className="text-muted-foreground mt-5 max-w-2xl font-mono text-sm leading-relaxed text-pretty">
            Sem painéis complicados nem dezenas de abas. Só o essencial, bem feito, para você
            descobrir uma queda em minutos, e não pelo cliente.
          </p>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <Reveal key={stat.label} delay={index * 0.08}>
                <div className="group border-border bg-card/60 relative h-full border p-7 transition-colors duration-300 hover:border-primary/40 hover:bg-primary/[0.03]">
                  <CornerAccents />
                  <div className="flex items-start justify-between gap-4">
                    <Icon
                      className="text-primary size-6 transition-transform duration-300 group-hover:scale-110"
                      aria-hidden="true"
                    />
                    <span className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.18em] uppercase">
                      0{index + 1}
                    </span>
                  </div>
                  <p className="font-mono mt-8 text-4xl font-bold tracking-tight tabular-nums lg:text-5xl">
                    <CountUp
                      to={stat.value}
                      prefix={"prefix" in stat ? stat.prefix : ""}
                      suffix={"suffix" in stat ? stat.suffix : ""}
                    />
                  </p>
                  <p className="font-mono mt-2 text-[0.6875rem] font-bold tracking-[0.14em] uppercase">
                    {stat.label}
                  </p>
                  <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
                    {stat.detail}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FeatureVisual({ kind }: { kind: Feature["visual"] }) {
  if (kind === "check") {
    return (
      <div className="mt-7 border-t pt-5">
        <div className="flex items-center justify-between gap-3 font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">
          <span>Linha do tempo · 30 min</span>
          <span className="text-primary">HTTP 200 a 299</span>
        </div>
        <div className="mt-3 flex h-12 items-end gap-1" aria-hidden="true">
          {[44, 52, 48, 60, 55, 62, 58, 54, 46, 52, 66, 59, 50, 57, 64, 61, 55, 49, 53, 58].map(
            (height, index) => (
              <span
                key={index}
                style={{ height: `${height}%` }}
                className={index === 11 ? "bg-primary flex-1" : "bg-primary/35 flex-1"}
              />
            ),
          )}
        </div>
      </div>
    );
  }

  if (kind === "incident") {
    return (
      <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t pt-5 font-mono text-[0.625rem] tracking-wider uppercase">
        <span className="border border-red-300 bg-red-50 px-2 py-2 text-center text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          Falha 1
        </span>
        <ArrowRight className="text-muted-foreground size-3.5" aria-hidden="true" />
        <span className="border-primary/40 bg-primary/10 text-primary px-2 py-2 text-center border">
          Falha 2 · abre
        </span>
        <span className="text-muted-foreground col-span-3 mt-1 text-center text-[0.625rem]">
          1 sucesso fecha o incidente
        </span>
      </div>
    );
  }

  if (kind === "discord") {
    return (
      <div className="mt-7 border-t pt-5">
        <div className="border-border bg-background/70 flex gap-3 border p-3">
          <span className="bg-primary/15 text-primary grid size-8 shrink-0 place-items-center border border-primary/30">
            <BellRing className="size-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0 font-mono text-[0.6875rem] leading-relaxed">
            <p className="font-bold tracking-wider uppercase">SentinelX</p>
            <p className="text-muted-foreground">Loja online ficou fora do ar</p>
            <p className="text-muted-foreground mt-0.5 text-[0.625rem]">HTTP 503 · há 2 min</p>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "history") {
    return (
      <div className="mt-7 grid grid-cols-3 gap-2 border-t pt-5">
        {[
          { label: "24 h", value: "99,9%" },
          { label: "7 d", value: "99,4%" },
          { label: "30 d", value: "99,1%" },
        ].map((item) => (
          <div key={item.label} className="border-border bg-background/60 border p-3">
            <p className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-wider uppercase">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{item.value}</p>
          </div>
        ))}
        <div className="col-span-3 flex h-8 items-end gap-0.5" aria-hidden="true">
          {[50, 62, 48, 55, 70, 60, 52, 44, 58, 64, 54, 48, 66, 72, 56, 50, 60, 68, 58, 52].map(
            (height, index) => (
              <span
                key={index}
                style={{ height: `${height}%` }}
                className={index === 8 ? "bg-red-500/70 flex-1" : "bg-primary/35 flex-1"}
              />
            ),
          )}
        </div>
      </div>
    );
  }

  if (kind === "status") {
    return (
      <div className="mt-7 border-t pt-5">
        <div className="border-border bg-background/70 flex items-center justify-between gap-2 border px-3 py-2.5 font-mono text-[0.6875rem]">
          <span className="text-primary truncate">/status/7k2m9x4p1q8a</span>
          <span className="text-muted-foreground flex shrink-0 items-center gap-1 tracking-wider uppercase">
            copiar <ArrowUpRight className="size-3" aria-hidden="true" />
          </span>
        </div>
        <p className="text-muted-foreground mt-3 font-mono text-[0.625rem] tracking-wider uppercase">
          Só nome, hostname e status, nunca seus dados
        </p>
      </div>
    );
  }

  return (
    <div className="mt-7 flex flex-wrap gap-2 border-t pt-5">
      {["Login GitHub", "Cookie HttpOnly", "Anti-SSRF", "Rate limit", "Webhook AES-GCM"].map(
        (item) => (
          <span
            key={item}
            className="border-border bg-background/60 flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[0.625rem] font-bold tracking-wider uppercase"
          >
            <Check className="text-primary size-3" aria-hidden="true" />
            {item}
          </span>
        ),
      )}
    </div>
  );
}

function FeaturesSection() {
  return (
    <section id="recursos" className="relative scroll-mt-24 overflow-hidden py-20 md:py-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dot-grid absolute inset-0 opacity-50" />
      </div>

      <div className="shell">
        <Reveal className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <SectionLabel>Recursos</SectionLabel>
          <h2 className="font-heading mt-5 text-4xl leading-[1.02] font-medium tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.75rem]">
            Monitoramento sem ruído, feito para{" "}
            <span className="text-primary">saber se está no ar</span>
          </h2>
          <p className="text-muted-foreground mt-5 max-w-2xl font-mono text-sm leading-relaxed text-pretty">
            Seis peças que resolvem o essencial sem transformar seu monitoramento em um segundo
            emprego.
          </p>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Reveal
                key={feature.title}
                delay={(index % 3) * 0.07}
                className={cn("h-full", feature.span)}
              >
                <article className="group border-border bg-card/60 hover:border-primary/40 hover:bg-primary/[0.03] relative flex h-full flex-col border p-6 transition-colors duration-300 sm:p-8">
                  <CornerAccents />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-primary bg-primary/10 border-primary/25 grid size-10 place-items-center border transition-transform duration-300 group-hover:scale-105">
                      <Icon className="size-[1.15rem]" aria-hidden="true" />
                    </span>
                    <span className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.18em] uppercase">
                      [ 0{index + 1} ]
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold tracking-tight text-balance">
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground mt-2.5 text-sm leading-relaxed">
                    {feature.description}
                  </p>
                  <div className="mt-auto">
                    <FeatureVisual kind={feature.visual} />
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  return (
    <section
      id="como-funciona"
      className="relative scroll-mt-24 overflow-hidden border-y py-20 md:py-28"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid absolute inset-0 opacity-60" />
      </div>

      <div className="shell">
        <Reveal className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <SectionLabel>Como funciona</SectionLabel>
          <h2 className="font-heading mt-5 text-4xl leading-[1.02] font-medium tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.75rem]">
            Do login ao primeiro alerta em <span className="text-primary">três passos</span>
          </h2>
          <p className="text-muted-foreground mt-5 max-w-2xl font-mono text-sm leading-relaxed text-pretty">
            Você não precisa configurar servidor, instalar agente nem mexer em DNS.
          </p>
        </Reveal>

        <ol className="mt-14 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.number} className="h-full">
              <Reveal delay={index * 0.1} className="h-full">
                <div className="group border-border bg-card/70 relative flex h-full flex-col border p-6 sm:p-8">
                  <CornerAccents />
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className="font-heading text-primary text-5xl leading-none font-medium tracking-tighter tabular-nums sm:text-6xl"
                      aria-hidden="true"
                    >
                      {step.number.padStart(2, "0")}
                    </span>
                    <span className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.18em] uppercase">
                      Passo {step.number}
                    </span>
                  </div>
                  <div className="bg-border mt-6 h-px w-full" />
                  <h3 className="mt-6 text-xl font-semibold tracking-tight">
                    <span className="sr-only">Passo {step.number}: </span>
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground mt-2.5 text-sm leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>

        <Reveal delay={0.15} className="mt-4">
          <div className="border-border bg-card/70 relative flex flex-col gap-4 border p-5 sm:flex-row sm:gap-5 sm:p-6">
            <CornerAccents />
            <span className="bg-primary/10 text-primary border-primary/25 grid size-10 shrink-0 place-items-center border">
              <Info className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h3 className="font-mono text-xs font-bold tracking-[0.12em] uppercase">
                Regras claras, sem surpresa
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                <strong className="text-foreground font-semibold">No ar</strong> é uma resposta
                final HTTP 200 a 299 em até 10 segundos, com no máximo 3 redirecionamentos. Um
                monitor pausado aparece como{" "}
                <strong className="text-foreground font-semibold">Pausado</strong> e o tempo de
                pausa não conta na disponibilidade. Ao retomar, um incidente aberto só fecha depois
                de uma verificação bem-sucedida.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function DemoMonitorCard({ monitor }: { monitor: DemoMonitor }) {
  return (
    <article className="bg-card/70 relative flex h-full flex-col border p-5 sm:p-6">
      <CornerAccents />
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={monitor.status} />
        <Badge variant="muted">Exemplo</Badge>
      </div>

      <div className="mt-4">
        <h3 className="text-base font-semibold tracking-tight sm:text-lg">{monitor.name}</h3>
        <p className="text-muted-foreground mt-1 flex items-center gap-1.5 font-mono text-xs">
          <Globe className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{monitor.host}</span>
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px border bg-border">
        <div className="bg-background/80 px-3.5 py-3">
          <dt className="text-muted-foreground font-mono text-[0.625rem] leading-snug tracking-wider uppercase">
            Disponibilidade 24 h
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums">
            {monitor.availability24h}
          </dd>
        </div>
        <div className="bg-background/80 px-3.5 py-3">
          <dt className="text-muted-foreground font-mono text-[0.625rem] leading-snug tracking-wider uppercase">
            Tempo médio de resposta
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums">{monitor.avgResponse}</dd>
        </div>
      </dl>

      {monitor.openIncidentSummary ? (
        <div className="mt-4 flex items-start gap-3 border border-red-300 bg-red-50 px-3.5 py-3 text-xs text-red-950 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="leading-snug font-semibold">Incidente aberto há 18 min</p>
            <p className="text-current/85 leading-relaxed">{monitor.openIncidentSummary}</p>
          </div>
        </div>
      ) : null}

      {monitor.pausedNote ? (
        <div className="mt-4 flex items-start gap-3 border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
          <CirclePause className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="leading-snug font-semibold">Monitoramento pausado</p>
            <p className="text-current/85 leading-relaxed">{monitor.pausedNote}</p>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <h4 className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.14em] uppercase">
          Incidentes recentes (exemplo)
        </h4>
        <ul className="mt-2 space-y-2">
          {monitor.recentIncidents.map((incident) => {
            const isOpen = incident.status === "open";
            return (
              <li key={incident.id} className="bg-background/60 border-border border px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="text-xs font-semibold sm:text-sm">{incident.title}</p>
                  <span
                    className={cn(
                      "font-mono inline-flex items-center gap-1 border px-2 py-0.5 text-[0.5625rem] font-bold tracking-wider uppercase",
                      isOpen
                        ? "border-red-300 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                        : "border-lime-300 bg-lime-50 text-lime-800 dark:border-primary/30 dark:bg-primary/10 dark:text-primary",
                    )}
                  >
                    {isOpen ? (
                      <CircleAlert className="size-3" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                    )}
                    {isOpen ? "Aberto" : "Resolvido"}
                  </span>
                </div>
                <p className="text-muted-foreground mt-1 font-mono text-[0.625rem] tracking-wider uppercase">
                  {incident.whenLabel} · duração: {incident.durationLabel}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-muted-foreground mt-auto flex items-center gap-1.5 pt-4 font-mono text-[0.625rem] tracking-wider uppercase">
        <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
        Última verificação de exemplo: {monitor.lastCheckLabel}
      </p>
    </article>
  );
}

function DemoSection({ user }: { user: { login: string } | null }) {
  const upCount = DEMO_MONITORS.filter((monitor) => monitor.status === "up").length;
  const downCount = DEMO_MONITORS.filter((monitor) => monitor.status === "down").length;
  const pausedCount = DEMO_MONITORS.filter((monitor) => monitor.status === "paused").length;

  const summary = [
    { label: "Monitores de exemplo", value: DEMO_MONITORS.length },
    { label: "No ar", value: upCount },
    { label: "Fora do ar", value: downCount },
    { label: "Pausados", value: pausedCount },
  ];

  return (
    <section id="demonstracao" className="scroll-mt-24 py-20 md:py-28">
      <div className="shell">
        <Reveal>
          <div className="border-border bg-card relative overflow-hidden border p-6 sm:p-10 lg:p-14">
            <CornerAccents />
            <div
              aria-hidden="true"
              className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60"
            />
            <div
              aria-hidden="true"
              className="hero-glow pointer-events-none absolute -top-24 -right-16 size-80"
            />

            <div className="relative">
              <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <Badge variant="outline" className="bg-background/60">
                    <Eye aria-hidden="true" />
                    Demonstração
                  </Badge>
                  <h2 className="font-heading mt-5 text-3xl leading-[1.02] font-medium tracking-[-0.035em] text-balance sm:text-4xl lg:text-5xl">
                    Veja o painel por dentro, <span className="text-primary">sem criar conta</span>
                  </h2>
                  <p className="text-muted-foreground mt-4 text-base leading-relaxed">
                    Um cenário de exemplo com três monitores: um no ar, um fora do ar com incidente
                    aberto e um pausado. Os dados são fictícios, somente leitura e claramente
                    identificados como exemplo.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
                  {user ? (
                    <Button asChild size="lg" className="w-full sm:w-auto">
                      <Link to="/app">
                        Abrir painel
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <LoginCta className="w-full sm:w-auto" />
                  )}
                  <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                    <Link to="/#como-funciona">
                      Ver como funciona
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="mt-7 flex items-start gap-3 border border-sky-300 bg-sky-50 px-4 py-3.5 text-sm text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="leading-snug font-semibold">Dados de exemplo (somente leitura)</p>
                  <p className="text-current/85 text-sm leading-relaxed">
                    Dados fictícios, congelados em {DEMO_REFERENCE_LABEL}. Nada aqui é criado,
                    alterado ou enviado aos nossos servidores, e nenhuma conta é necessária.
                  </p>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-px border bg-border lg:grid-cols-4">
                {summary.map((item) => (
                  <div key={item.label} className="bg-card px-4 py-4 sm:px-5">
                    <dt className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.14em] uppercase">
                      {item.label}
                    </dt>
                    <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <ul className="mt-4 grid gap-4 lg:grid-cols-3">
                {DEMO_MONITORS.map((monitor) => (
                  <li key={monitor.id} className="h-full">
                    <DemoMonitorCard monitor={monitor} />
                  </li>
                ))}
              </ul>

              <p className="mt-6">
                <Link
                  to="/status/m7aadnk7zhvs"
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1.5 font-mono text-[0.6875rem] font-bold tracking-[0.12em] uppercase underline underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  Ver página pública real
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section id="perguntas" className="scroll-mt-24 pb-20 md:pb-28">
      <div className="shell grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <Reveal>
          <SectionLabel>Perguntas frequentes</SectionLabel>
          <h2 className="font-heading mt-5 text-3xl leading-[1.02] font-medium tracking-[-0.035em] text-balance sm:text-4xl lg:text-5xl">
            Dúvidas? <span className="text-primary">A gente responde.</span>
          </h2>
          <p className="text-muted-foreground mt-4 max-w-md text-base leading-relaxed">
            O que você precisa saber antes de colocar seus sites para monitorar.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="border-border border-t">
            {FAQ_ITEMS.map((item, index) => (
              <details key={item.question} className="group border-border border-b">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-sm font-semibold select-none sm:text-base [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start gap-4">
                    <span className="text-primary font-mono text-[0.6875rem] font-bold tracking-widest">
                      0{index + 1}
                    </span>
                    {item.question}
                  </span>
                  <ChevronDown
                    className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="text-muted-foreground pr-6 pb-6 pl-9 text-sm leading-relaxed">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta({ user }: { user: { login: string } | null }) {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="shell">
        <Reveal>
          <div className="bg-primary text-primary-foreground relative overflow-hidden px-6 py-12 sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.16] [background-image:radial-gradient(circle_at_center,currentColor_1px,transparent_1px)] [background-size:22px_22px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full border border-current opacity-20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -bottom-36 size-96 rounded-full border border-dashed border-current opacity-20"
            />
            <div className="relative mx-auto max-w-3xl text-center">
              <h2 className="font-heading text-4xl leading-[0.98] font-medium tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
                Durma tranquilo.
                <br />O SentinelX fica de olho.
              </h2>
              <p className="text-primary-foreground/85 mx-auto mt-5 max-w-xl text-base leading-relaxed">
                Entre com sua conta do GitHub, cadastre seus sites e receba o primeiro alerta no
                Discord quando algo sair do ar.
              </p>
              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                {user ? (
                  <Button
                    asChild
                    size="lg"
                    className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 w-full sm:w-auto"
                  >
                    <Link to="/app">
                      Abrir painel
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="lg"
                    className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 w-full sm:w-auto"
                  >
                    <a href="/api/auth/github">
                      <GithubIcon className="size-4" />
                      Entrar com GitHub
                    </a>
                  </Button>
                )}
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-primary-foreground/40 text-primary-foreground hover:border-primary-foreground/70 hover:bg-primary-foreground/10 w-full sm:w-auto"
                >
                  <Link to="/#demonstracao">
                    <Eye aria-hidden="true" />
                    Ver demonstração
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function LandingPage() {
  const meQuery = useMe();
  const user = meQuery.data?.user ?? null;
  const [searchParams, setSearchParams] = useSearchParams();
  const errorParam = searchParams.get("erro");

  const loginAlert =
    errorParam === "oauth"
      ? {
          variant: "destructive" as const,
          title: "Não foi possível entrar com o GitHub",
          description:
            "A autorização foi cancelada ou expirou. Tente novamente. Se persistir, verifique a configuração do aplicativo GitHub.",
        }
      : errorParam === "sessao"
        ? {
            variant: "warning" as const,
            title: "Sua sessão expirou",
            description: "Entre novamente com o GitHub para acessar o painel.",
          }
        : null;

  function dismissAlert() {
    const next = new URLSearchParams(searchParams);
    next.delete("erro");
    setSearchParams(next, { replace: true });
  }

  return (
    <PublicLayout variant="auth">
      <Hero user={user} loginAlert={loginAlert} onDismissAlert={dismissAlert} />
      <HowItWorksSection />
      <FeaturesSection />
      <StatsSection />
      <DemoSection user={user} />
      <FaqSection />
      <FinalCta user={user} />
    </PublicLayout>
  );
}
