"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { desbloquearAudio, somLigado, tocarAlerta } from "../som";

const INTERVALO = 5_000;
const INTERVALO_MAX = 60_000;
/** Telas que se atualizam sozinhas quando algo muda nos pedidos. */
const AO_VIVO = ["/app/pedidos", "/app/mesas"];

type Pulso = { versao: string; agora: number; novos: { id: string; numero: number; cliente: string | null; bairro: string | null }[] };

let pausas = 0;
/** Suspende a atualização automática (ex.: enquanto um cartão é arrastado). Devolve a função que retoma. */
export function pausarPulso() {
  pausas++;
  return () => {
    pausas = Math.max(0, pausas - 1);
  };
}

/**
 * Fica no shell do painel: consulta /api/pedidos/pulso em segundo plano,
 * recarrega o quadro quando algo muda (sem piscar: router.refresh mantém filtros e busca)
 * e avisa com som + notificação quando chega pedido do cardápio digital.
 */
export function PulsoPedidos() {
  const router = useRouter();
  const pathname = usePathname();
  const [, iniciar] = useTransition();
  const rota = useRef(pathname);
  const versao = useRef<string | null>(null);
  const desde = useRef(0);
  const naoVistos = useRef(0);

  useEffect(() => {
    rota.current = pathname;
  }, [pathname]);

  // O navegador só deixa tocar som depois de uma interação com a página.
  useEffect(() => {
    const liberar = () => desbloquearAudio();
    window.addEventListener("pointerdown", liberar, { once: true });
    window.addEventListener("keydown", liberar, { once: true });
    return () => {
      window.removeEventListener("pointerdown", liberar);
      window.removeEventListener("keydown", liberar);
    };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let espera = INTERVALO;
    let ativo = true;
    let emCurso = false;
    const tituloOriginal = document.title;

    function restaurarTitulo() {
      if (naoVistos.current) {
        naoVistos.current = 0;
        document.title = document.title.replace(/^\(\d+\) /, "");
      }
    }

    async function consultar() {
      if (emCurso || !ativo) return;
      emCurso = true;
      try {
        const r = await fetch(`/api/pedidos/pulso${desde.current ? `?desde=${desde.current}` : ""}`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const p: Pulso = await r.json();
        espera = INTERVALO;
        desde.current = p.agora;

        if (p.novos.length) avisarNovos(p.novos);
        const mudou = versao.current !== null && versao.current !== p.versao;
        versao.current = p.versao;
        if (mudou && pausas === 0 && AO_VIVO.some((r) => rota.current.startsWith(r))) {
          iniciar(() => router.refresh());
        }
      } catch {
        espera = Math.min(espera * 2, INTERVALO_MAX); // servidor fora ou sessão expirada: tenta mais devagar
      } finally {
        emCurso = false;
        agendar();
      }
    }

    function agendar() {
      clearTimeout(timer);
      if (ativo) timer = setTimeout(consultar, espera);
    }

    function avisarNovos(novos: Pulso["novos"]) {
      if (somLigado()) tocarAlerta();
      for (const n of novos) {
        toast(`Novo pedido online #${n.numero}`, {
          description: [n.cliente, n.bairro].filter(Boolean).join(" · ") || "Cardápio digital",
          duration: 15_000,
          action: { label: "Ver", onClick: () => router.push(`/app/pedidos/${n.id}`) },
        });
      }
      if (document.visibilityState === "hidden") {
        naoVistos.current += novos.length;
        document.title = `(${naoVistos.current}) ${document.title.replace(/^\(\d+\) /, "")}`;
      }
    }

    function aoVoltar() {
      if (document.visibilityState === "visible") {
        restaurarTitulo();
        espera = INTERVALO;
        void consultar();
      }
    }

    void consultar();
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      ativo = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
      if (naoVistos.current) document.title = tituloOriginal;
    };
  }, [router]);

  return null;
}
