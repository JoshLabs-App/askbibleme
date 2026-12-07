import "@/app/(app-shell)/music/music-home.css";
import { MusicHomeClient } from "@/components/music/MusicHomeClient";
import type { MusicCompanionStore } from "@/lib/music-companion/types";
import bootstrapMusic from "../generated/bootstrap-music.json";

export default function MusicHomeLazyPage() {
  return (
    <MusicHomeClient
      initialStore={(bootstrapMusic as { musicStore: unknown }).musicStore as unknown as MusicCompanionStore}
      layout="templateChrome"
    />
  );
}
