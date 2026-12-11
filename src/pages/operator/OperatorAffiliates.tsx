import { useEffect, useRef, useState } from "react";
import {
  Megaphone,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  MapPin,
  UploadCloud,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";
import {
  getOperatorAffiliates,
  uploadOperatorAffiliateBanner,
  createOperatorAffiliate,
  updateOperatorAffiliate,
  deleteOperatorAffiliate,
  OperatorAffiliateSlide,
  getStoredOperatorData,
} from "../../services/operatorService";

const MAX_SLOTS = 2;
const PLATFORM_SLIDES = 3;

const OperatorAffiliates = () => {
  const storedOp = getStoredOperatorData();

  const [slides, setSlides] = useState<OperatorAffiliateSlide[]>([]);
  const [pincode, setPincode] = useState<string>(storedOp?.pincode || "");
  const [city, setCity] = useState<string>(storedOp?.city || "");
  const [area, setArea] = useState<string>(storedOp?.area || "");
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<OperatorAffiliateSlide | null>(null);
  const [targetSlot, setTargetSlot] = useState<number>(1);
  const [title, setTitle] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [useUrlMode, setUseUrlMode] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busySlideId, setBusySlideId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  const loadAffiliates = async () => {
    setLoading(true);
    try {
      const res = await getOperatorAffiliates();
      if (res?.data) {
        setSlides(res.data.slides || []);
        setPincode(res.data.pincode || storedOp?.pincode || "");
        setCity(res.data.city || storedOp?.city || "");
        setArea(res.data.area || storedOp?.area || "");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load affiliate slots";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAffiliates();
  }, []);

  const clearFileSelection = () => {
    if (bannerPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(null);
    setBannerPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCreateModal = (slotNumber: number) => {
    clearFileSelection();
    setEditingSlide(null);
    setTargetSlot(slotNumber);
    setTitle("");
    setAffiliateLink("");
    setImageUrl("");
    setUseUrlMode(false);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (slide: OperatorAffiliateSlide) => {
    clearFileSelection();
    setEditingSlide(slide);
    setTargetSlot(slide.displayOrder || 1);
    setTitle(slide.name);
    setAffiliateLink(slide.affiliateLink);
    setImageUrl(slide.imageUrl);
    setBannerPreview(slide.imageUrl);
    setUseUrlMode(false);
    setIsActive(slide.isActive);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingSlide(null);
    clearFileSelection();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      showToast("Please select a JPEG, PNG, or WebP banner image.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Banner image must be under 5 MB.", "error");
      return;
    }

    if (bannerPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast("Ad title is required.", "error");
      return;
    }
    if (!affiliateLink.trim()) {
      showToast("Target affiliate or product link is required.", "error");
      return;
    }

    setSaving(true);
    try {
      let finalImageUrl = imageUrl.trim();

      if (useUrlMode) {
        if (!finalImageUrl) {
          showToast("Please paste a valid banner image URL.", "error");
          setSaving(false);
          return;
        }
      } else if (bannerFile) {
        const uploadRes = await uploadOperatorAffiliateBanner(bannerFile);
        finalImageUrl = uploadRes.data.imageUrl;
      } else if (editingSlide && bannerPreview) {
        finalImageUrl = editingSlide.imageUrl;
      } else {
        showToast("Please upload a banner image or paste an image URL.", "error");
        setSaving(false);
        return;
      }

      if (editingSlide) {
        const res = await updateOperatorAffiliate(editingSlide._id, {
          name: title.trim(),
          imageUrl: finalImageUrl,
          affiliateLink: affiliateLink.trim(),
          displayOrder: targetSlot,
          isActive,
        });
        setSlides((prev) =>
          prev.map((s) => (s._id === editingSlide._id ? res.data : s))
        );
        closeModal();
        showToast(`Local affiliate "${res.data.name}" updated for pincode ${pincode}.`);
      } else {
        const res = await createOperatorAffiliate({
          name: title.trim(),
          imageUrl: finalImageUrl,
          affiliateLink: affiliateLink.trim(),
          displayOrder: targetSlot,
          isActive,
        });
        setSlides((prev) => [...prev, res.data]);
        closeModal();
        showToast(`Local affiliate "${res.data.name}" published for pincode ${pincode}!`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save affiliate ad";
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (slide: OperatorAffiliateSlide) => {
    setBusySlideId(slide._id);
    try {
      const res = await updateOperatorAffiliate(slide._id, { isActive: !slide.isActive });
      setSlides((prev) => prev.map((s) => (s._id === slide._id ? res.data : s)));
      showToast(
        res.data.isActive
          ? `"${res.data.name}" is now live in pincode ${pincode}.`
          : `"${res.data.name}" paused.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update slide status";
      showToast(msg, "error");
    } finally {
      setBusySlideId(null);
    }
  };

  const handleDelete = async (slide: OperatorAffiliateSlide) => {
    if (
      !window.confirm(
        `Delete "${slide.name}" from pincode ${pincode}? This will free up the slot immediately.`
      )
    ) {
      return;
    }

    setBusySlideId(slide._id);
    try {
      await deleteOperatorAffiliate(slide._id);
      setSlides((prev) => prev.filter((s) => s._id !== slide._id));
      showToast(`"${slide.name}" deleted. Slot is now free.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete affiliate slide";
      showToast(msg, "error");
    } finally {
      setBusySlideId(null);
    }
  };

  const activeCount = slides.filter((s) => s.isActive).length;
  const totalCustomerSlides = activeCount + PLATFORM_SLIDES;

  // Map slides onto Slot 1 and Slot 2 cleanly
  const slot1 = slides.find((s) => s.displayOrder === 1) || slides[0] || null;
  const slot2 =
    slides.find((s) => s._id !== slot1?._id && s.displayOrder === 2) ||
    slides.find((s) => s._id !== slot1?._id) ||
    null;

  return (
    <div className="space-y-6">
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 border ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          <p className="text-sm font-medium">{notification.message}</p>
        </div>
      )}

      {/* Territory Overview Banner */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-gray-900">
                  Local Affiliate Ads &amp; Banners
                </h2>
                {pincode && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800">
                    <MapPin className="w-3 h-3" />
                    Pincode {pincode}
                    {area || city ? ` · ${[area, city].filter(Boolean).join(", ")}` : ""}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Promote local products in your pincode only. Your 2 reserved slots appear{" "}
                <strong>first</strong> in the customer app carousel before the{" "}
                {PLATFORM_SLIDES} platform default slides.
              </p>
            </div>
          </div>

          {/* Live Carousel Pill */}
          <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 flex-shrink-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
              Customer Carousel in {pincode || "Your Pincode"}
            </div>
            <div className="text-lg font-bold text-teal-950 mt-0.5 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              {totalCustomerSlides} of 5 Slides Active
            </div>
            <div className="text-xs text-teal-700 mt-0.5">
              {activeCount}/2 Local Operator + {PLATFORM_SLIDES} Platform Default
            </div>
          </div>
        </div>

        {/* Visual 5-Slot Order Strip */}
        <div className="mt-5 pt-4 border-t border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
            Customer App Slide Order (for pincode {pincode || "yours"})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[1, 2].map((num) => {
              const s = num === 1 ? slot1 : slot2;
              const live = s && s.isActive;
              return (
                <div
                  key={`op-${num}`}
                  className={`rounded-lg px-3 py-2 border text-xs ${
                    live
                      ? "bg-teal-50 border-teal-300 text-teal-900"
                      : "bg-gray-50 border-dashed border-gray-300 text-gray-400"
                  }`}
                >
                  <div className="font-bold">
                    {live ? `Shown First · Slot ${num}` : `Slot ${num} (${s ? "Paused" : "Empty"})`}
                  </div>
                  <div className="truncate text-[11px] mt-0.5">
                    {live ? s.name : "Skipped if unused"}
                  </div>
                </div>
              );
            })}
            {[1, 2, 3].map((pNum) => (
              <div
                key={`plat-${pNum}`}
                className="rounded-lg px-3 py-2 border border-gray-200 bg-slate-50 text-slate-700 text-xs"
              >
                <div className="font-bold">Platform #{pNum}</div>
                <div className="text-[11px] text-slate-500 truncate">Managed by AdminJS</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2 Operator Slots Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 flex flex-col items-center justify-center text-gray-500">
          <Loader2 className="w-8 h-8 animate-spin text-teal-600 mb-2" />
          <p className="text-sm font-medium">Loading your affiliate slots...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { slotNumber: 1, slide: slot1 },
            { slotNumber: 2, slide: slot2 },
          ].map(({ slotNumber, slide }) =>
            slide ? (
              <div
                key={slide._id}
                className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-gray-100 border-b border-gray-100">
                    <img
                      src={slide.imageUrl}
                      alt={slide.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-900/80 text-white">
                        Slot {slotNumber}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          slide.isActive
                            ? "bg-emerald-500 text-white"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {slide.isActive ? "Live in Pincode" : "Paused"}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900 line-clamp-1">
                      {slide.name}
                    </h3>
                    <a
                      href={slide.affiliateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                      {slide.affiliateLink}
                    </a>
                    <p className="text-[11px] text-gray-400 mt-2">
                      Visible only to customers in pincode <strong>{slide.pincode}</strong>
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busySlideId === slide._id}
                    onClick={() => handleToggleActive(slide)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                      slide.isActive
                        ? "bg-white border-gray-300 text-gray-700 hover:bg-gray-100"
                        : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    {slide.isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Activate
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busySlideId === slide._id}
                      onClick={() => openEditModal(slide)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busySlideId === slide._id}
                      onClick={() => handleDelete(slide)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {busySlideId === slide._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={`empty-${slotNumber}`}
                className="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-8 flex flex-col items-center justify-center text-center min-h-[300px]"
              >
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
                  <Plus className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full mb-2">
                  Slot {slotNumber} of {MAX_SLOTS} Available
                </span>
                <h3 className="text-base font-bold text-gray-900">
                  Add Local Product Banner
                </h3>
                <p className="text-xs text-gray-500 max-w-xs mt-1 mb-5">
                  Upload a banner and affiliate link to promote local products exclusively in pincode{" "}
                  <strong>{pincode || "your zone"}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal(slotNumber)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Slot {slotNumber} Ad
                </button>
              </div>
            )
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold text-gray-900">
                {editingSlide
                  ? `Update Local Affiliate (Slot ${targetSlot})`
                  : `Add Local Affiliate (Slot ${targetSlot})`}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-5">
              This banner will only be shown to customers in pincode{" "}
              <strong className="text-teal-700">{pincode}</strong>.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Product / Promotion Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Fresh Local Mangoes 2kg Pack"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Affiliate / Product Link *
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://example.com/your-product"
                  value={affiliateLink}
                  onChange={(e) => setAffiliateLink(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              {/* Banner Upload / URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Banner Image *
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseUrlMode(!useUrlMode)}
                    className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    {useUrlMode ? "Switch to File Upload" : "Or paste Image URL"}
                  </button>
                </div>

                {!useUrlMode ? (
                  bannerPreview ? (
                    <div className="relative rounded-xl border border-teal-200 bg-teal-50/40 p-3">
                      <img
                        src={bannerPreview}
                        alt="Banner preview"
                        className="w-full h-36 object-cover rounded-lg border border-gray-200 bg-white"
                      />
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-gray-600 truncate">
                          {bannerFile?.name || "Current banner photo"}
                        </span>
                        <button
                          type="button"
                          onClick={clearFileSelection}
                          className="text-red-600 font-semibold hover:underline cursor-pointer"
                        >
                          Replace Photo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-gray-300 hover:border-teal-500 rounded-xl p-5 text-center cursor-pointer bg-gray-50/60 hover:bg-teal-50/20 transition-colors"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        <UploadCloud className="w-8 h-8 text-gray-400 mx-auto mb-1.5" />
                        <p className="text-xs font-semibold text-gray-700">
                          Click to upload banner image
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Wide landscape banner recommended (JPEG, PNG, WebP · max 5MB)
                        </p>
                      </div>
                      {editingSlide?.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setBannerPreview(editingSlide.imageUrl)}
                          className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                        >
                          Restore current banner
                        </button>
                      )}
                    </div>
                  )
                ) : (
                  <div className="space-y-2">
                    <input
                      type="url"
                      placeholder="https://example.com/banner.jpg"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt="URL preview"
                        className="w-full h-32 object-cover rounded-lg border border-gray-200 bg-gray-50"
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="operatorAffiliateActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <label
                  htmlFor="operatorAffiliateActive"
                  className="text-xs font-medium text-gray-700 cursor-pointer"
                >
                  Show immediately in pincode {pincode || "your area"}
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl shadow-xs cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : editingSlide ? (
                    "Update Ad"
                  ) : (
                    "Publish Ad"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OperatorAffiliates;
