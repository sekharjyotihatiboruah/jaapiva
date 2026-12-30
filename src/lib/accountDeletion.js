// Only operate on a committed request belonging to this signed-in account.
export async function finishDeletion(client, uid) {
  let previous;
  for (;;) {
    const { data, error } = await client.rpc("jaapiva_delete_status");
    if (error || data?.pending !== true || data.uid !== uid || !Array.isArray(data.files)) {
      throw new Error("Deletion status unavailable");
    }
    if (!data.files.length) break;
    const batch = JSON.stringify(data.files);
    if (batch === previous) throw new Error("Storage cleanup blocked");
    previous = batch;
    const groups = new Map();
    for (const { bucket, path } of data.files) {
      if (!["avatars", "verification-docs"].includes(bucket) || typeof path !== "string" ||
          !path.startsWith(uid + "/") || path.split("/").some(part => !part || part === ".." || part === ".")) {
        throw new Error("Unexpected file path");
      }
      if (!groups.has(bucket)) groups.set(bucket, []);
      groups.get(bucket).push(path);
    }
    for (const [bucket, paths] of groups) {
      const result = await client.storage.from(bucket).remove(paths);
      if (result.error) throw result.error;
    }
  }
  const result = await client.rpc("jaapiva_delete_finish", { p_uid: uid });
  if (result.error || result.data !== true) throw new Error("Deletion incomplete");
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign out required");
}
