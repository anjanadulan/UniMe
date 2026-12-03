"use client";

import { BotAvatar } from "bot-avatars";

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

  return (
    <div
      className="student-avatar__bot"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <BotAvatar
        type="ghost"
        face="mouth"
        state="default"
        size={size}
        color={pickColorFromSeed(avatarSeed)}
        shading="plastic"
        glasses="round"
        roundness={1}
        theme="auto"
      />
    </div>
  );
}
