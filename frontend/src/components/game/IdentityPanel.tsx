
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { mountAvatarPreview } from "@/game/avatarPreview";
import {
  apiMessage,
  useLogin,
  useLogout,
  useMe,
  useRegister,
  useUpdateAvatar,
} from "@/lib/identity";
import {
  apiMessage,
  useChangePassword,
  useLogin,
  useLogout,
  useMe,
  useRegister,
  useUpdateAvatar,
} from "@/lib/identity";
import type { AvatarT } from "@/lib/types";

const COLORS = [
  "#C81E1E", "#1E4B38", "#1D4ED8", "#7A4F9E",
  "#FF9F1C", "#0E9F8A", "#D9469E", "#475569",
];

const HATS: Array<{ value: string; label: string }> = [
  { value: "santa", label: "Mũ Noel" },
  { value: "beanie", label: "Mũ len vàng" },
  { value: "elf", label: "Mũ tiên xanh" },
];

function MiniPreview({ avatar }: { avatar: AvatarT }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const dispose = mountAvatarPreview(ref.current, avatar);
    return dispose;
  }, [avatar.body_color, avatar.hat]);

  return (
    <canvas
      ref={ref}
      className="h-44 w-full rounded-xl bg-gradient-to-b from-[#12203a] to-[#0b1522]"
    />
  );
}

export default function IdentityPanel() {
  const { data: me, isPending } = useMe();
  const register = useRegister();
  const login = useLogin();
  const updateAvatar = useUpdateAvatar();
  const logout = useLogout();

  const changePassword = useChangePassword();

const [showPasswordForm, setShowPasswordForm] = useState(false);
const [currentPassword, setCurrentPassword] = useState("");
const [newPassword, setNewPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");
  const [mode, setMode] = useState<"create" | "login">("create");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState<AvatarT>({
    body_color: COLORS[0],
    hat: "santa",
  });

  if (isPending) {
    return (
      <div
        className="hud-glass h-72 animate-pulse rounded-2xl"
        data-testid="identity-loading"
      />
    );
  }

  if (me) {
    return (
      <div className="hud-glass rounded-2xl p-5" data-testid="identity-card">
        <div className="flex gap-4">
          <div className="w-28 shrink-0">
            <MiniPreview avatar={me.avatar} />
          </div>

          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-amber-300">
              Nhân vật của bạn
            </p>
            <p
              data-testid="identity-nickname"
              className="truncate font-heading text-2xl text-white"
            >
              {me.nickname}
            </p>

            <p className="mt-1 text-xs text-slate-300">
              {me.has_password
                ? "Tài khoản đã có mật khẩu — bạn có thể đăng nhập lại trên thiết bị khác."
                : "Tài khoản chưa có mật khẩu."}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={`Chọn màu ${c}`}
                  data-testid={`avatar-color-${c.replace("#", "")}`}
                  className={`h-7 w-7 rounded-full border-2 ${
                    me.avatar.body_color === c
                      ? "border-amber-300"
                      : "border-white/20"
                  }`}
                  style={{ background: c }}
                  onClick={() =>
                    updateAvatar.mutate(
                      { body_color: c },
                      {
                        onSuccess: () => toast.success("Đã đổi màu áo!"),
                      }
                    )
                  }
                />
              ))}
            </div>

            <div className="mt-2 flex gap-1.5">
              {HATS.map((h) => (
                <Button
                  key={h.value}
                  size="xs"
                  variant={me.avatar.hat === h.value ? "default" : "secondary"}
                  data-testid={`avatar-hat-${h.value}`}
                  onClick={() =>
                    updateAvatar.mutate(
                      { hat: h.value },
                      {
                        onSuccess: () => toast.success("Đã đổi mũ!"),
                      }
                    )
                  }
                >
                  {h.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
        {!showPasswordForm ? (
          <Button
            variant="secondary"
            size="sm"
            className="mt-3 w-full"
            onClick={() => setShowPasswordForm(true)}
          >
            Đổi mật khẩu
          </Button>
        ) : (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();

              if (newPassword !== confirmPassword) {
                toast.error("Mật khẩu xác nhận không khớp.");
                return;
              }

              changePassword.mutate(
                {
                  current_password: currentPassword,
                  new_password: newPassword,
                },
                {
                  onSuccess: () => {
                    toast.success("Đã đổi mật khẩu thành công!");
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setShowPasswordForm(false);
                  },
                  onError: (err) => toast.error(apiMessage(err)),
                }
              );
            }}
          >
            <div>
              <Label htmlFor="current-password" className="text-slate-200">
                PIN hoặc mật khẩu hiện tại
              </Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="bg-white/10 text-white"
                required
              />
            </div>

            <div>
              <Label htmlFor="new-password" className="text-slate-200">
                Mật khẩu mới
              </Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Ít nhất 8 ký tự"
                className="bg-white/10 text-white"
                required
              />
            </div>

            <div>
              <Label htmlFor="confirm-password" className="text-slate-200">
                Nhập lại mật khẩu mới
              </Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                className="bg-white/10 text-white"
                required
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                className="flex-1"
                disabled={changePassword.isPending}
              >
                {changePassword.isPending ? "Đang đổi…" : "Xác nhận đổi"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowPasswordForm(false)}
              >
                Hủy
              </Button>
            </div>
          </form>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 w-full text-slate-300"
          data-testid="btn-logout"
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, {
              onSuccess: () => toast("Đã thoát nhân vật. Hẹn gặp lại!"),
              onError: (err) => toast.error(apiMessage(err)),
            })
          }
        >
          {logout.isPending ? "Đang đăng xuất…" : "Thoát nhân vật"}
        </Button>
      </div>
    );
  }

  return (
    <div className="hud-glass rounded-2xl p-5" data-testid="identity-card">
      <div className="flex gap-4">
        <div className="w-28 shrink-0">
          <MiniPreview avatar={avatar} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex gap-1.5">
            <Button
              size="sm"
              variant={mode === "create" ? "default" : "secondary"}
              data-testid="tab-create-character"
              onClick={() => setMode("create")}
            >
              Tạo tài khoản
            </Button>

            <Button
              size="sm"
              variant={mode === "login" ? "default" : "secondary"}
              data-testid="tab-login-character"
              onClick={() => setMode("login")}
            >
              Đăng nhập
            </Button>
          </div>

          {mode === "create" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();

                register.mutate(
                  { nickname, avatar, password },
                  {
                    onSuccess: () =>
                      toast.success(
                        `Chào mừng ${nickname} đến làng Giáng sinh!`
                      ),
                    onError: (err) => toast.error(apiMessage(err)),
                  }
                );
              }}
            >
              <div>
                <Label htmlFor="nickname" className="text-slate-200">
                  Tên nhân vật
                </Label>
                <Input
                  id="nickname"
                  data-testid="input-guest-nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ví dụ: Minh, Hoa, Phong…"
                  minLength={2}
                  maxLength={16}
                  className="bg-white/10 text-white"
                  required
                />
              </div>

              <div>
                <Label className="text-slate-200">Màu áo</Label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Chọn màu ${c}`}
                      data-testid={`avatar-color-${c.replace("#", "")}`}
                      className={`h-7 w-7 rounded-full border-2 ${
                        avatar.body_color === c
                          ? "border-amber-300"
                          : "border-white/20"
                      }`}
                      style={{ background: c }}
                      onClick={() =>
                        setAvatar((a) => ({ ...a, body_color: c }))
                      }
                    />
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-slate-200">Mũ</Label>
                <div className="mt-1 flex gap-1.5">
                  {HATS.map((h) => (
                    <Button
                      key={h.value}
                      type="button"
                      size="xs"
                      variant={avatar.hat === h.value ? "default" : "secondary"}
                      data-testid={`avatar-hat-${h.value}`}
                      onClick={() =>
                        setAvatar((a) => ({ ...a, hat: h.value }))
                      }
                    >
                      {h.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="register-password" className="text-slate-200">
                  Mật khẩu
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="register-password"
                    data-testid="input-register-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ít nhất 8 ký tự"
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    className="bg-white/10 text-white"
                    required
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? "Ẩn" : "Hiện"}
                  </Button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                data-testid="btn-create-character"
                disabled={register.isPending}
              >
                {register.isPending ? "Đang tạo…" : "Tạo tài khoản và vào làng"}
              </Button>
            </form>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();

                login.mutate(
                  { nickname, password },
                  {
                    onSuccess: () =>
                      toast.success(`Mừng bạn trở lại, ${nickname}!`),
                    onError: (err) => toast.error(apiMessage(err)),
                  }
                );
              }}
            >
              <div>
                <Label htmlFor="login-nickname" className="text-slate-200">
                  Tên nhân vật
                </Label>
                <Input
                  id="login-nickname"
                  data-testid="input-login-nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={16}
                  autoComplete="username"
                  className="bg-white/10 text-white"
                  required
                />
              </div>

              <div>
                <Label htmlFor="login-password" className="text-slate-200">
                  Mật khẩu
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="login-password"
                    data-testid="input-login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="bg-white/10 text-white"
                    required
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? "Ẩn" : "Hiện"}
                  </Button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                data-testid="btn-login-character"
                disabled={login.isPending}
              >
                {login.isPending ? "Đang vào…" : "Đăng nhập"}
              </Button>

              <p className="text-xs text-slate-400">
                Dùng đúng tên nhân vật và mật khẩu đã đăng ký để vào lại.
                Tài khoản PIN cũ vẫn có thể đăng nhập bằng PIN cũ.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
