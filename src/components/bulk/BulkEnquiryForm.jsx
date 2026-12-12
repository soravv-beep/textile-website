/**
 * <BulkEnquiryForm /> — three-step RFQ used on /bulk-orders.
 *
 * Step 1 About you · Step 2 Product · Step 3 Delivery + review.
 *
 * Behaviour
 *   - Floating labels on every text field; selects and dates keep the label up.
 *   - Inline validation on blur and on "Continue", with aria-live summaries and
 *     focus moved to the first invalid field.
 *   - Drag-and-drop reference upload (JPG/PNG/WebP/PDF, 10 MB) with a preview
 *     and a keyboard-reachable file input.
 *   - Review summary before submit, then a success screen with a reference
 *     number and the next steps.
 *   - Submits through services/bulkEnquiry.js → POST /api/bulk-enquiry.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import Button from "../ui/Button.jsx";
import { CONTACT, ROUTES } from "../../constants/routes.js";
import { submitBulkEnquiry } from "../../services/bulkEnquiry.js";

const CATALOGUE = "/wovenhaat-trade-catalogue.pdf";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s()-]{7,20}$/;
const MOQ = 50;

const STEPS = [
  { title: "About you" },
  { title: "Product" },
  { title: "Delivery" }
];

const STEP_FIELDS = [
  ["company", "contactName", "email", "phone", "country", "businessType"],
  ["productType", "quantity", "size", "material"],
  ["city", "deliveryCountry", "deadline"]
];

const BUSINESS_TYPES = [
  "Retailer / boutique",
  "Interior designer",
  "Hotel / hospitality",
  "Online brand",
  "Export / distributor",
  "Other"
];

const PRODUCT_TYPES = [
  "Rugs & dhurries",
  "Cushion covers",
  "Throws & blankets",
  "Table & kitchen linen",
  "Curtains & drapes",
  "Mixed / private label"
];

const MATERIALS = ["Wool", "Cotton", "Jute", "Chenille", "Linen", "Silk blend", "Not sure yet"];

const EMPTY = {
  company: "",
  contactName: "",
  email: "",
  phone: "",
  country: "",
  businessType: "",
  productType: "",
  quantity: "",
  size: "",
  material: "",
  colour: "",
  notes: "",
  city: "",
  deliveryCountry: "",
  deadline: "",
  samples: true,
  website: "" // honeypot
};

const REQUIRED = {
  company: "Add the company or studio name.",
  contactName: "Add the person we should speak to.",
  email: "Add a work email address.",
  phone: "Add a phone number with the country code.",
  country: "Which country are you based in?",
  businessType: "Choose a business type.",
  productType: "Choose what we are making.",
  quantity: `Add the quantity in pieces (minimum ${MOQ}).`,
  size: "Add a size or a size range.",
  material: "Choose a material, or pick “Not sure yet”.",
  city: "Add the delivery city.",
  deliveryCountry: "Add the delivery country."
};

const todayValue = () => new Date().toISOString().slice(0, 10);

function validateField(name, values) {
  const raw = values[name];
  const value = typeof raw === "string" ? raw.trim() : raw;

  if (REQUIRED[name] && !value) return REQUIRED[name];

  if (name === "email" && value && !EMAIL_RE.test(value)) {
    return "That email address doesn't look right.";
  }
  if (name === "phone" && value && !PHONE_RE.test(value)) {
    return "Use 7–20 digits; spaces, + and brackets are fine.";
  }
  if (name === "quantity" && value) {
    const qty = Number(value);
    if (!Number.isInteger(qty) || qty < 1) return "Quantity must be a whole number.";
    if (qty < MOQ) {
      return `Our trade minimum is ${MOQ} pieces per design. For smaller runs, order from the retail collection.`;
    }
  }
  if (name === "deadline" && value) {
    if (value < todayValue()) return "Choose today or a future date.";
  }
  return "";
}

function validateStep(index, values) {
  return STEP_FIELDS[index].reduce((acc, name) => {
    const message = validateField(name, values);
    if (message) acc[name] = message;
    return acc;
  }, {});
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* Static label above the control — never a floating placeholder. */
function TextField({ name, label, form, errors, onChange, onBlur, ...rest }) {
  const error = errors[name];
  return (
    <div className={`rfq-field${error ? " is-error" : ""}`}>
      <label htmlFor={`rfq-${name}`}>{label}</label>
      <input
        id={`rfq-${name}`}
        name={name}
        value={form[name]}
        onChange={onChange(name)}
        onBlur={() => onBlur(name)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `rfq-${name}-error` : undefined}
        {...rest}
      />
      {error && (
        <p className="rfq-error" id={`rfq-${name}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* Select with the same label-above layout. */
function SelectField({ name, label, options, placeholder, form, errors, onChange, onBlur }) {
  const error = errors[name];
  return (
    <div className={`rfq-field${error ? " is-error" : ""}`}>
      <label htmlFor={`rfq-${name}`}>{label}</label>
      <select
        id={`rfq-${name}`}
        name={name}
        value={form[name]}
        onChange={onChange(name)}
        onBlur={() => onBlur(name)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `rfq-${name}-error` : undefined}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && (
        <p className="rfq-error" id={`rfq-${name}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function BulkEnquiryForm({ headingId = "bulk-rfq-h" }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const [reference, setReference] = useState("");
  const [mocked, setMocked] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const cardRef = useRef(null);
  const successRef = useRef(null);

  /* Object URLs must be revoked or the preview leaks memory. */
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /* Move focus to the success panel so screen readers announce it. */
  useEffect(() => {
    if (status === "done") successRef.current?.focus();
  }, [status]);

  const update = (name) => (event) => {
    const value =
      event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  /* Inline validation: only when the field loses focus, never while typing. */
  const handleBlur = (name) => {
    const message = validateField(name, form);
    setErrors((prev) => ({ ...prev, [name]: message || undefined }));
  };

  const scrollToCard = () => {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToStep = (index) => {
    setStep(index);
    setNotice("");
    window.setTimeout(() => {
      /* Focus the new step heading so screen readers announce where they are,
         then bring the card into view without a second scroll jump. */
      cardRef.current?.querySelector(".rfq__legend")?.focus({ preventScroll: true });
      scrollToCard();
    }, 60);
  };

  const continueTo = (index) => {
    const found = validateStep(step, form);
    setErrors((prev) => {
      const next = { ...prev };
      STEP_FIELDS[step].forEach((name) => {
        delete next[name];
      });
      return { ...next, ...found };
    });

    const messages = Object.values(found);
    if (messages.length > 0) {
      setNotice(
        `${messages.length} ${messages.length === 1 ? "field needs" : "fields need"} attention before you continue.`
      );
      window.setTimeout(() => {
        document.querySelector("#rfq [aria-invalid='true']")?.focus();
      }, 40);
      return;
    }

    setNotice("");
    goToStep(index);
  };

  const acceptFile = (candidate) => {
    if (!candidate) return;
    const typeOk =
      ACCEPTED_TYPES.includes(candidate.type) ||
      /\.(jpe?g|png|webp|pdf)$/i.test(candidate.name);
    if (!typeOk) {
      setFileError("Use a JPG, PNG, WebP or PDF file.");
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFileError("That file is larger than 10 MB. Please compress it and try again.");
      return;
    }
    setFileError("");
    setFile(candidate);
  };

  const removeFile = () => {
    setFile(null);
    setFileError("");
    const input = document.getElementById("rfq-file");
    if (input) input.value = "";
  };

  const resetForm = () => {
    setForm(EMPTY);
    setErrors({});
    setNotice("");
    setFile(null);
    setFileError("");
    setReference("");
    setMocked(false);
    setSubmitError("");
    setStatus("idle");
    setStep(0);
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (step < STEPS.length - 1) {
      continueTo(step + 1);
      return;
    }

    const found = {
      ...validateStep(0, form),
      ...validateStep(1, form),
      ...validateStep(2, form)
    };
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setNotice("A few fields still need attention. Check the highlighted lines.");
      // Errors can live on a step that is currently hidden — jump back there.
      const failingStep = STEP_FIELDS.findIndex((fields) =>
        fields.some((name) => found[name])
      );
      if (failingStep >= 0 && failingStep !== step) setStep(failingStep);
      window.setTimeout(() => {
        document.querySelector("#rfq [aria-invalid='true']")?.focus();
      }, 80);
      return;
    }
    if (fileError) {
      setNotice("Please fix the file attachment before submitting.");
      return;
    }

    setNotice("");
    setSubmitError("");
    setStatus("sending");
    try {
      const result = await submitBulkEnquiry({ ...form, file });
      setReference(result.reference);
      setMocked(result.mocked);
      setStatus("done");
    } catch (error) {
      setStatus("idle");
      setSubmitError(error.message);
    }
  };

  /* ---------- success ---------- */

  if (status === "done") {
    return (
      <div className="rfq rfq--done" ref={successRef} tabIndex={-1} aria-live="polite">
        <span className="bo-eyebrow">Enquiry received</span>
        <h2 id={headingId}>Thank you — your brief is with the studio</h2>
        <div className="rfq-done__ref">
          <span className="bo-label">Reference</span>
          <strong>{reference}</strong>
        </div>
        <p>
          Quote the reference if you write to{" "}
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>. A person reads every
          enquiry — no ticket queue.
        </p>

        <div className="rfq-done__next">
          <h3>What happens next</h3>
          <ol>
            <li>
              <strong>Within 24 hours</strong> — the studio reviews the brief and
              confirms the spec is complete.
            </li>
            <li>
              <strong>Within 48 hours</strong> — a costed quote, sample plan and
              delivery schedule land in your inbox.
            </li>
            <li>
              <strong>7–10 days</strong> — the sample is woven on the production loom
              and couriered for approval.
            </li>
          </ol>
        </div>

        {mocked && (
          <p className="rfq-done__demo">
            Demo mode: <code>/api/bulk-enquiry</code> is not connected yet, so this
            reference is stored in this browser only. Connect the endpoint to save
            enquiries server-side.
          </p>
        )}

        <div className="rfq__nav">
          <Button as="a" href={CATALOGUE} variant="outline" download>
            Download catalogue
          </Button>
          <Button variant="ghost" onClick={resetForm}>
            Start another enquiry
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- form ---------- */

  return (
    <form className="rfq" onSubmit={onSubmit} noValidate data-rfq ref={cardRef}>
      <header className="rfq__head">
        <span className="bo-eyebrow">Request a quote</span>
        <h2 id={headingId}>Tell us about the project</h2>
        <p>
          Three short steps. A costed quote, sample plan and lead time come back
          within 48 hours. Required fields are marked *.
        </p>
      </header>

      <div
        className="rfq__progress"
        role="progressbar"
        aria-label="Enquiry progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
        aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].title}`}
      >
        <p className="rfq__step-status" role="status" aria-live="polite">
          Step {step + 1} of {STEPS.length}
          <span className="rfq__step-status-name"> · {STEPS[step].title}</span>
        </p>
        <ol className="rfq__steps" aria-hidden="true">
          {STEPS.map((item, index) => (
            <li
              key={item.title}
              className={
                index === step ? "is-active" : index < step ? "is-done" : ""
              }
            >
              {item.title}
            </li>
          ))}
        </ol>
      </div>

      <p className="rfq__notice" role="status" aria-live="polite">
        {notice}
      </p>

      {/* STEP 1 — ABOUT YOU */}
      {step === 0 && (
        <fieldset className="rfq__body">
          <legend className="rfq__legend" tabIndex={-1}>
            About you
          </legend>
          <div className="rfq-grid">
            <TextField
              name="company"
              label="Company / studio *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="organization"
              type="text"
            />
            <TextField
              name="contactName"
              label="Contact name *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="name"
              type="text"
            />
            <TextField
              name="email"
              label="Work email *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="email"
              type="email"
              inputMode="email"
            />
            <TextField
              name="phone"
              label="Phone (with country code) *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="tel"
              type="tel"
              inputMode="tel"
            />
            <TextField
              name="country"
              label="Country *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="country-name"
              type="text"
            />
            <SelectField
              name="businessType"
              label="Business type *"
              options={BUSINESS_TYPES}
              placeholder="Select one"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
            />
          </div>
        </fieldset>
      )}

      {/* STEP 2 — PRODUCT */}
      {step === 1 && (
        <fieldset className="rfq__body">
          <legend className="rfq__legend" tabIndex={-1}>
            Product
          </legend>
          <div className="rfq-grid">
            <SelectField
              name="productType"
              label="Product type *"
              options={PRODUCT_TYPES}
              placeholder="Select one"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
            />
            <div className={`rfq-field${errors.quantity ? " is-error" : ""}`}>
              <label htmlFor="rfq-quantity">Quantity (pieces) *</label>
              <input
                id="rfq-quantity"
                name="quantity"
                type="number"
                min={MOQ}
                step="1"
                inputMode="numeric"
                value={form.quantity}
                onChange={update("quantity")}
                onBlur={() => handleBlur("quantity")}
                aria-invalid={errors.quantity ? "true" : undefined}
                aria-describedby={`rfq-quantity-hint${errors.quantity ? " rfq-quantity-error" : ""}`}
              />
              <p className="rfq-hint" id="rfq-quantity-hint">
                Trade minimum {MOQ} pieces per design.
              </p>
              {errors.quantity && (
                <p className="rfq-error" id="rfq-quantity-error" role="alert">
                  {errors.quantity}
                </p>
              )}
            </div>
            <TextField
              name="size"
              label="Size or size range *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              type="text"
            />
            <SelectField
              name="material"
              label="Material *"
              options={MATERIALS}
              placeholder="Select one"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
            />
            <TextField
              name="colour"
              label="Colour or thread code"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              type="text"
              placeholder=" "
            />
          </div>
          <p className="rfq-hint rfq-hint--block" id="rfq-colour-hint">
            DMC, Pantone or a physical swatch reference — e.g. “DMC 3778”. Optional.
          </p>

          <div className="rfq-upload-block">
            <label className="rfq-label" htmlFor="rfq-file">
              Design or reference file
            </label>
            <div
              className={`rfq-upload${dragging ? " is-dragging" : ""}${
                fileError ? " is-error" : ""
              }`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                acceptFile(event.dataTransfer.files?.[0]);
              }}
            >
              <input
                id="rfq-file"
                className="rfq-upload__input"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                aria-describedby="rfq-file-hint"
                onChange={(event) => acceptFile(event.target.files?.[0])}
              />
              <span className="rfq-upload__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 16V5m0 0L7.5 9.5M12 5l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4.5 16.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2.5" strokeLinecap="round" />
                </svg>
              </span>
              <span className="rfq-upload__text">
                <strong>Drop a file here, or browse</strong>
                <small id="rfq-file-hint">JPG, PNG, WebP or PDF · up to 10 MB</small>
              </span>
              <span className="rfq-upload__browse" aria-hidden="true">
                Browse files
              </span>
            </div>

            {file && (
              <div className="rfq-file">
                {preview ? (
                  <img src={preview} alt={`Preview of ${file.name}`} />
                ) : (
                  <span className="rfq-file__doc" aria-hidden="true">
                    PDF
                  </span>
                )}
                <span className="rfq-file__meta">
                  <strong>{file.name}</strong>
                  <small>{formatBytes(file.size)}</small>
                </span>
                <button
                  type="button"
                  className="rfq-file__remove"
                  onClick={removeFile}
                  aria-label={`Remove ${file.name}`}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
            {fileError && (
              <p className="rfq-error" role="alert">
                {fileError}
              </p>
            )}
          </div>

          <div className="rfq-field rfq-field--area">
            <label htmlFor="rfq-notes">Notes (optional)</label>
            <textarea
              id="rfq-notes"
              name="notes"
              rows={4}
              value={form.notes}
              onChange={update("notes")}
            />
          </div>
        </fieldset>
      )}

      {/* STEP 3 — DELIVERY + REVIEW */}
      {step === 2 && (
        <fieldset className="rfq__body">
          <legend className="rfq__legend" tabIndex={-1}>
            Delivery
          </legend>
          <div className="rfq-grid">
            <TextField
              name="city"
              label="Delivery city *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="address-level2"
              type="text"
            />
            <TextField
              name="deliveryCountry"
              label="Delivery country *"
              form={form}
              errors={errors}
              onChange={update}
              onBlur={handleBlur}
              autoComplete="country-name"
              type="text"
            />
            <div className={`rfq-field${errors.deadline ? " is-error" : ""}`}>
              <label htmlFor="rfq-deadline">Ideal delivery date (optional)</label>
              <input
                id="rfq-deadline"
                name="deadline"
                type="date"
                min={todayValue()}
                value={form.deadline}
                onChange={update("deadline")}
                onBlur={() => handleBlur("deadline")}
                aria-invalid={errors.deadline ? "true" : undefined}
                aria-describedby={errors.deadline ? "rfq-deadline-error" : undefined}
              />
              {errors.deadline && (
                <p className="rfq-error" id="rfq-deadline-error" role="alert">
                  {errors.deadline}
                </p>
              )}
            </div>
            <label className="rfq-check">
              <input
                type="checkbox"
                name="samples"
                checked={form.samples}
                onChange={update("samples")}
              />
              <span>
                <strong>Send samples before production</strong>
                <small>Recommended — the sample fee is credited against the run.</small>
              </span>
            </label>
          </div>

          {/* Review — everything the studio will receive. */}
          <div className="rfq-review">
            <h3>Review your enquiry</h3>
            {[
              {
                step: 0,
                title: "About you",
                rows: [
                  ["Company", form.company],
                  ["Contact", form.contactName],
                  ["Email", form.email],
                  ["Phone", form.phone],
                  ["Country", form.country],
                  ["Business type", form.businessType]
                ]
              },
              {
                step: 1,
                title: "Product",
                rows: [
                  ["Product", form.productType],
                  ["Quantity", form.quantity ? `${form.quantity} pieces` : ""],
                  ["Size", form.size],
                  ["Material", form.material],
                  ["Colour / thread code", form.colour],
                  ["Reference file", file?.name]
                ]
              },
              {
                step: 2,
                title: "Delivery",
                rows: [
                  ["City", form.city],
                  ["Country", form.deliveryCountry],
                  ["Deadline", form.deadline],
                  ["Samples", form.samples ? "Requested" : "Not requested"]
                ]
              }
            ].map((group) => (
              <div className="rfq-review__group" key={group.title}>
                <div className="rfq-review__head">
                  <h4>{group.title}</h4>
                  <button type="button" className="rfq-review__edit" onClick={() => goToStep(group.step)}>
                    Edit
                  </button>
                </div>
                <dl>
                  {group.rows.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {submitError && (
        <p className="rfq__submit-error" role="alert">
          {submitError} You can also write to{" "}
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
        </p>
      )}

      {/* Honeypot — hidden from people and assistive tech. */}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="rfq-website">Website (leave blank)</label>
        <input
          id="rfq-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={update("website")}
        />
      </div>

      <div className="rfq__nav">
        {step > 0 && (
          <Button variant="ghost" onClick={() => goToStep(step - 1)}>
            Back
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button variant="primary" arrow onClick={() => continueTo(step + 1)}>
            Continue
          </Button>
        ) : (
          <Button
            type="submit"
            variant="primary"
            loading={status === "sending"}
            arrow
          >
            Submit enquiry
          </Button>
        )}
      </div>

      <p className="rfq__privacy">
        Your details are used only to answer this enquiry — never sold or added to a
        mailing list. See the{" "}
        <Link to={ROUTES.shippingReturns}>privacy note</Link>.
      </p>
    </form>
  );
}
