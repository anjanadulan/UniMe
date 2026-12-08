"use client";

import { useEffect, useState, type ComponentType } from "react";

type BotAvatarComponent = ComponentType<{
  type?: string;
  face?: string;
  state?: string;
  size?: number;
  color?: string;
  shading?: string;
  glasses?: string;
  roundness?: number;
  theme?: string;
}>;

type StudentAvatarProps = {
  avatarUrl?: string | null;
  avatarSeed: string;
  displayName: string;
  size?: number;
};

const PALETTE = [
  "#0d6e5c",
  "#10b981",
  "#0f766e",
  "#059669",
  "#0284c7",
  "#2563eb",
  "#7c3aed",
  "#d97706",
];

function pickColorFromSeed(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export default function StudentAvatar({
  avatarUrl,
  avatarSeed,
  displayName,
  size = 72,
}: StudentAvatarProps) {
  const [BotAvatarComp, setBotAvatarComp] = useState<BotAvatarComponent | null>(null);

  useEffect(() => {
    if (avatarUrl) return;
    let active = true;
    void import("bot-avatars").then((mod) => {
      if (active) {
        setBotAvatarComp(() => mod.BotAvatar as unknown as BotAvatarComponent);
      }
    });
    return () => {
      active = false;
    };
  }, [avatarUrl]);

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={`${displayName} avatar`}
        width={size}
        height={size}
        className="student-avatar__img"
        style={{ width: size, height: size }}
        referrerPolicy="no-referrer"
      />
    );
  }

  const color = pickColorFromSeed(avatarSeed);
  const initial = (displayName.trim()[0] ?? "U").toUpperCase();

  return (
    <div
      className="student-avatar__bot"
      style={{
        width: size,
        height: size,
        backgroundColor: BotAvatarComp ? undefined : color,
        color: "#ffffff",
        fontWeight: 600,
        fontSize: Math.max(12, Math.round(size * 0.4)),
      }}
      aria-hidden="true"
    >
      {BotAvatarComp ? (
        <BotAvatarComp
          type="ghost"
          face="mouth"
          state="default"
          size={size}
          color={color}
          shading="plastic"
          glasses="round"
          roundness={1}
          theme="auto"
        />
      ) : (
        initial
      )}
    </div>
  );
}
