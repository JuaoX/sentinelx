import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

export interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Revela o conteúdo ao entrar na viewport. Respeita `prefers-reduced-motion`:
 * nesse caso o conteúdo aparece imediatamente, sem deslocamento.
 */
export function Reveal({ children, className, delay = 0, y = 18 }: RevealProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export interface CountUpProps {
  to: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  /** Casas decimais opcionais (ex.: 1 para "99,9"). */
  decimals?: number;
}

/**
 * Número que conta de 0 até o valor final quando entra na tela. O valor final
 * já está no DOM antes da animação; leitores de tela e testes nunca veem zero.
 */
export function CountUp({ to, prefix = "", suffix = "", className, decimals = 0 }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduceMotion = useReducedMotion();

  const format = (value: number) =>
    value.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  useEffect(() => {
    if (!inView || reduceMotion || !ref.current) {
      return;
    }

    const node = ref.current;
    const controls = animate(0, to, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        node.textContent = `${prefix}${format(latest)}${suffix}`;
      },
      onComplete: () => {
        node.textContent = `${prefix}${format(to)}${suffix}`;
      },
    });

    return () => controls.stop();
    // `format` é derivado apenas de `decimals`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduceMotion, to, prefix, suffix, decimals]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {format(to)}
      {suffix}
    </span>
  );
}
