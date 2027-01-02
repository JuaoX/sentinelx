import { Link } from "react-router";

import { cn } from "@/client/lib/utils";

const LOGO_WIDTH = 814;
const LOGO_HEIGHT = 144;

/**
 * Marca oficial do SentinelX: monograma S + wordmark, com variantes próprias
 * para os temas escuro (texto claro) e claro (texto escuro).
 */
export function Logo({ className, to = "/" }: { className?: string; to?: string }) {
  return (
    <Link
      to={to}
      aria-label="SentinelX: página inicial"
      className={cn(
        "inline-flex shrink-0 items-center rounded-none focus-visible:outline-2 focus-visible:outline-offset-4",
        className,
      )}
    >
      <img
        src="/brand/sentinelx-logo-light.png"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        className="block h-7 w-auto sm:h-8 dark:hidden"
      />
      <img
        src="/brand/sentinelx-logo-dark.png"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        className="hidden h-7 w-auto sm:h-8 dark:block"
      />
    </Link>
  );
}
