"use client";

import { useSyncExternalStore } from "react";

/**
 * Alerta sonoro de pedido novo, sintetizado com Web Audio (sem arquivo de áudio).
 * Navegadores só liberam som depois de um clique/tecla na página: `desbloquearAudio`
 * é chamado na primeira interação e deixa o contexto pronto.
 */

const CHAVE = "pedidos:som";
let ctx: AudioContext | null = null;
const ouvintes = new Set<() => void>();

export function desbloquearAudio() {
  if (typeof window === "undefined") return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume().then(avisar);
  avisar();
}

export const audioLiberado = () => ctx?.state === "running";

/** Três notas curtas e ascendentes: chama a atenção sem ser estridente. */
export function tocarAlerta() {
  if (!ctx || ctx.state !== "running") return false;
  const inicio = ctx.currentTime + 0.02;
  [784, 988, 1319].forEach((freq, i) => {
    const t = inicio + i * 0.14;
    const osc = ctx!.createOscillator();
    const ganho = ctx!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(0.35, t + 0.015);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(ganho).connect(ctx!.destination);
    osc.start(t);
    osc.stop(t + 0.34);
  });
  return true;
}

function avisar() {
  ouvintes.forEach((f) => f());
}

function assinar(f: () => void) {
  ouvintes.add(f);
  const aoArmazenar = (e: StorageEvent) => e.key === CHAVE && f();
  window.addEventListener("storage", aoArmazenar);
  return () => {
    ouvintes.delete(f);
    window.removeEventListener("storage", aoArmazenar);
  };
}

export const somLigado = () => typeof window !== "undefined" && localStorage.getItem(CHAVE) !== "0";

export function definirSom(ligado: boolean) {
  localStorage.setItem(CHAVE, ligado ? "1" : "0");
  avisar();
}

/** Preferência de som (salva no navegador) e se o navegador já liberou o áudio. */
export function useSom() {
  const ligado = useSyncExternalStore(assinar, somLigado, () => true);
  const liberado = useSyncExternalStore(assinar, audioLiberado, () => false);
  return { ligado, liberado };
}
