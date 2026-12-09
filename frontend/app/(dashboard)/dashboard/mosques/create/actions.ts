"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";

export type CreateMosqueState = { error: string | null };

/** Takmir yang belum punya masjid (mis. pendaftaran masjid gagal saat registrasi) mendaftarkannya di sini. */
export async function createMosqueAction(_prev: CreateMosqueState, formData: FormData): Promise<CreateMosqueState> {
  const field = (k: string) => String(formData.get(k) ?? "").trim();
  const body = {
    mosque_name: field("mosque_name"),
    city: field("city"),
    address: field("address"),
    bank_account_number: field("bank_account_number"),
  };
  if (Object.values(body).some((v) => v === "")) return { error: "Semua kolom wajib diisi." };
  try {
    await apiFetch("/mosques", { method: "POST", json: body });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  // Header dashboard (layout) menampilkan nama masjid: muat ulang juga
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/mosques/me");
}
