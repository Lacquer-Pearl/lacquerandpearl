"use client";

import { useState } from "react";
import { useSave, useUI } from "@/lib/store";
import type { Artwork } from "@/lib/game";
import ArtworkResult from "@/components/ArtworkResult";
import GalleryScreen from "./GalleryScreen";

export default function ResultScreen() {
  const last = useUI(s => s.lastArtwork);
  const art = useSave(s => s.gallery.find(piece => piece.id === last?.id)) ?? last;
  return art ? <CurrentResult key={art.id} art={art} /> : null;
}

function CurrentResult({ art }: { art: Artwork }) {
  const [collection, setCollection] = useState(false);
  return <>
    <div hidden={collection}><ArtworkResult art={art} onCollection={() => { window.scrollTo(0,0); setCollection(true); }} /></div>
    {collection && <GalleryScreen onReturn={() => setCollection(false)} />}
  </>;
}
