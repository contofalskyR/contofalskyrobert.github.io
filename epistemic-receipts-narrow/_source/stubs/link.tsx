import type { AnchorHTMLAttributes, ReactNode } from "react";
import { toHash } from "./navigation";
type P = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; children?: ReactNode };
export default function Link({ href, prefetch: _p, ...rest }: P) { return <a href={toHash(href)} {...rest} />; }
