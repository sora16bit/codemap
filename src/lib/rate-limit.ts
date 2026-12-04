// 公開デモの使いすぎ対策：同じ接続元からの呼び出し回数を、一定時間ごとに数えて制限する。
// サーバーのメモリで数えるだけの簡易な仕組み（Vercel の実行環境ごとに別に数える）。
// 普通に使う人が引っかからない程度の上限にしている。

const WINDOW_MS = 10 * 60 * 1000; // 10分
const hits = new Map<string, number[]>();

/** 接続元の識別子（Vercel では x-forwarded-for の先頭が利用者のアドレス）。 */
export function clientId(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") ?? "";
  return fwd.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
}

/** 上限を超えていたら true。超えていなければ1回分を記録して false。 */
export function isRateLimited(key: string, limit: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, list] of hits) {
      if (!list.length || now - list[list.length - 1] > WINDOW_MS) hits.delete(k);
    }
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

export function tooManyRequests(): Response {
  return Response.json(
    { error: "短い時間に呼び出しが多すぎます。少し待ってから試してください" },
    { status: 429, headers: { "Retry-After": "600" } },
  );
}
