import { z } from "zod";

export const lecturerSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Họ và tên cần ít nhất 2 ký tự")
      .max(100, "Họ và tên tối đa 100 ký tự"),
    title: z.string().trim().max(100).optional(),
    departments: z
      .string()
      .trim()
      .min(2, "Tên khoa / bộ môn cần ít nhất 2 ký tự")
      .max(100),
    password: z
      .string()
      .refine(
        (val) => val.length === 0 || val.length >= 6,
        "Mật khẩu mới cần tối thiểu 6 ký tự",
      ),
    confirmPassword: z.string(),
  })
  .refine(
    (data) => !data.password || data.password === data.confirmPassword,
    {
      message: "Mật khẩu xác nhận không khớp",
      path: ["confirmPassword"],
    },
  );

export type LecturerSettingsFormValues = z.infer<typeof lecturerSettingsSchema>;
