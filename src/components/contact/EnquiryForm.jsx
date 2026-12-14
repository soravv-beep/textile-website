/**
 * <EnquiryForm /> — the shared enquiry form (Dev 1).
 *
 * Used on /contact and on /bulk-orders. Fields: Name, Email, Phone (+91
 * default), Enquiry Type, Quantity (only for bulk-style enquiries), Message.
 * The bulk variant adds Company / studio, Product interest and Delivery
 * timeline. Full-width burnt-orange submit, privacy line underneath, inline
 * validation (email format, 10-digit phone, required), a honeypot field for
 * spam, and a success state with an animated checkmark.
 *
 * Props:
 *   defaultType  preselected enquiry type — "Retail" on Contact,
 *                "Bulk Order" on /bulk-orders
 *   source       sent with the payload so the studio knows which page it came from
 *   variant      "bulk" reveals the trade fields
 *   submitLabel  CTA text
 *
 * Submission: POSTs JSON to import.meta.env.VITE_FORM_ENDPOINT. Until that env
 * var is configured in .env.local the form runs in demo mode and reports the
 * same success message locally, so the page is testable before the endpoint
 * exists. Never commit a real endpoint with credentials in it.
 */
import { useState } from "react";

import Button from "../ui/Button.jsx";
import SuccessCheck from "../../animations/SuccessCheck.jsx";
import { CONTACT, ROUTES } from "../../constants/routes.js";
import { API_BASE_URL } from "../../services/apiClient.js";
import { Link } from "react-router-dom";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[6-9]\d{9}$/;
const ENDPOINT = import.meta.env.VITE_FORM_ENDPOINT || `${API_BASE_URL}/contact-enquiry`;

const ENQUIRY_TYPES = ["Retail", "Bulk Order", "Custom Design", "Other"];

const INTERESTS = [
  "Rugs & dhurries",
  "Cushion covers",
  "Throws & blankets",
  "Table & kitchen linen",
  "Curtains & drapes",
  "Mixed / private label"
];

const TIMELINES = [
  "Within 2 weeks",
  "1–2 months",
  "3–6 months",
  "Planning ahead — no date yet"
];

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  type: "Retail",
  quantity: "",
  organisation: "",
  interest: "",
  timeline: "",
  message: "",
  website: "" // honeypot — real users never see or fill this
};

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Please tell us your name.";
  if (!form.email.trim()) errors.email = "Please add an email address.";
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = "That email address doesn't look right.";
  const digits = form.phone.replace(/\D/g, "").replace(/^91/, "");
  if (!form.phone.trim()) errors.phone = "Please add a phone number.";
  else if (!PHONE_RE.test(digits)) errors.phone = "Enter a 10-digit mobile number.";
  if (!form.type) errors.type = "Please choose an enquiry type.";
  if (form.type === "Bulk Order") {
    const qty = Number(form.quantity);
    if (!form.quantity) errors.quantity = "How many pieces do you need?";
    else if (!Number.isFinite(qty) || qty < 1) errors.quantity = "Quantity must be a number above 0.";
  }
  if (!form.message.trim()) errors.message = "Please add a short message.";
  return errors;
}

export default function EnquiryForm({
  defaultType = "Retail",
  source = "contact-page",
  variant = "contact",
  submitLabel = "Send Enquiry"
}) {
  const [form, setForm] = useState(() => ({ ...EMPTY, type: defaultType }));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | done

  const update = (key) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      const firstInvalid = document.querySelector("[data-enquiry] [aria-invalid='true']");
      firstInvalid?.focus();
      return;
    }

    setStatus("sending");
    try {
      if (ENDPOINT) {
        const cleanPhone = form.phone.replace(/\D/g, "").replace(/^91/, "");
        const response = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, phone: cleanPhone, source })
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data?.message || `Enquiry failed: ${response.status}`);
        }
      }
      setStatus("done");
      setForm({ ...EMPTY, type: defaultType });
    } catch (err) {
      setStatus("idle");
      setErrors({ message: err?.message || "We couldn't send that just now — please email us directly." });
    }
  };

  if (status === "done") {
    return (
      <div className="enquiry-success" role="status">
        <SuccessCheck size={52} />
        <h3>Thanks! We'll reply within 24 hours.</h3>
        <p>
          Your enquiry is with the studio team in Panipat. For anything urgent,
          call us on <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a>.
        </p>
        <Button variant="ghost" onClick={() => setStatus("idle")}>
          Send another enquiry
        </Button>
      </div>
    );
  }

  const isBulk = form.type === "Bulk Order";

  return (
    <form className="enquiry-form" onSubmit={onSubmit} noValidate data-enquiry>
      <div className="form-row">
        <div className={`form-group${errors.name ? " field--error" : ""}`}>
          <label htmlFor="eq-name">Name *</label>
          <input
            id="eq-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={form.name}
            onChange={update("name")}
            aria-invalid={errors.name ? "true" : undefined}
            aria-describedby={errors.name ? "eq-name-error" : undefined}
          />
          {errors.name && (
            <p className="form-error" id="eq-name-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        <div className={`form-group${errors.email ? " field--error" : ""}`}>
          <label htmlFor="eq-email">Email *</label>
          <input
            id="eq-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="your@email.com"
            value={form.email}
            onChange={update("email")}
            aria-invalid={errors.email ? "true" : undefined}
            aria-describedby={errors.email ? "eq-email-error" : undefined}
          />
          {errors.email && (
            <p className="form-error" id="eq-email-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>
      </div>

      <div className="form-row">
        <div className={`form-group${errors.phone ? " field--error" : ""}`}>
          <label htmlFor="eq-phone">Phone *</label>
          <div className="phone-field">
            <span className="phone-field__prefix" aria-hidden="true">
              +91
            </span>
            <input
              id="eq-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98765 43210"
              maxLength={10}
              value={form.phone}
              onChange={update("phone")}
              aria-invalid={errors.phone ? "true" : undefined}
              aria-describedby={errors.phone ? "eq-phone-error" : undefined}
            />
          </div>
          {errors.phone && (
            <p className="form-error" id="eq-phone-error" role="alert">
              {errors.phone}
            </p>
          )}
        </div>

        <div className={`form-group${errors.type ? " field--error" : ""}`}>
          <label htmlFor="eq-type">Enquiry type *</label>
          <select id="eq-type" name="type" value={form.type} onChange={update("type")}>
            {ENQUIRY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Trade-only context — helps the studio quote without a follow-up email */}
      {variant === "bulk" && (
        <>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="eq-organisation">Company / studio (optional)</label>
              <input
                id="eq-organisation"
                name="organisation"
                type="text"
                autoComplete="organization"
                placeholder="Store, studio or hotel name"
                value={form.organisation}
                onChange={update("organisation")}
              />
            </div>

            <div className="form-group">
              <label htmlFor="eq-interest">Product interest</label>
              <select
                id="eq-interest"
                name="interest"
                value={form.interest}
                onChange={update("interest")}
              >
                <option value="">Not sure yet</option>
                {INTERESTS.map((interest) => (
                  <option key={interest} value={interest}>
                    {interest}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="eq-timeline">Delivery timeline</label>
            <select
              id="eq-timeline"
              name="timeline"
              value={form.timeline}
              onChange={update("timeline")}
            >
              <option value="">Flexible</option>
              {TIMELINES.map((timeline) => (
                <option key={timeline} value={timeline}>
                  {timeline}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {/* Quantity appears only for bulk enquiries */}
      {isBulk && (
        <div className={`form-group${errors.quantity ? " field--error" : ""}`}>
          <label htmlFor="eq-quantity">Quantity (pieces) *</label>
          <input
            id="eq-quantity"
            name="quantity"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            placeholder="e.g. 40"
            value={form.quantity}
            onChange={update("quantity")}
            aria-invalid={errors.quantity ? "true" : undefined}
            aria-describedby={errors.quantity ? "eq-quantity-error" : undefined}
          />
          {errors.quantity && (
            <p className="form-error" id="eq-quantity-error" role="alert">
              {errors.quantity}
            </p>
          )}
          <p className="form-hint">
            Planning a larger run? Tell us in the message and we'll send a volume price list.
          </p>
        </div>
      )}

      <div className={`form-group${errors.message ? " field--error" : ""}`}>
        <label htmlFor="eq-message">Message *</label>
        <textarea
          id="eq-message"
          name="message"
          rows={5}
          placeholder="Tell us what you're looking for — sizes, colours, timelines…"
          value={form.message}
          onChange={update("message")}
          aria-invalid={errors.message ? "true" : undefined}
          aria-describedby={errors.message ? "eq-message-error" : undefined}
        />
        {errors.message && (
          <p className="form-error" id="eq-message-error" role="alert">
            {errors.message}
          </p>
        )}
      </div>

      {/* Honeypot: hidden from users and screen readers, bots fill it in. */}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="eq-website">Website (leave blank)</label>
        <input
          id="eq-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={update("website")}
        />
      </div>

      <Button type="submit" variant="primary" block arrow loading={status === "sending"}>
        {submitLabel}
      </Button>

      <p className="form-hint enquiry-form__privacy">
        Your details are only used to answer this enquiry. See our{" "}
        <Link to={ROUTES.shippingReturns}>privacy note</Link>.
      </p>
    </form>
  );
}
