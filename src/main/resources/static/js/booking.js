
// ==========================================
// booking.js
// Responsible ONLY for booking appointments
// ==========================================

const Booking = (() => {

    //-------------------------------------------------
    // Controls
    //-------------------------------------------------
    let form;
    let status;
    let cabinetWindow;
    let cabinetContent;
    let closeCabinet;
    let telegramLinkButton;
    let telegramPhone = "";

    //-------------------------------------------------
    // Initialize
    //-------------------------------------------------

    function init() {

    // TEMPORARY DIAGNOSTIC
   /* const debugElement = document.createElement("div");

    debugElement.id = "bookingInitDiagnostic";
    debugElement.textContent = "DEBUG: Booking.init() EXECUTED";

    debugElement.style.cssText = `
        display: block;
        padding: 8px;
        margin: 8px 0;
        background: #d4edda;
        color: #155724;
        border: 1px solid #28a745;
        border-radius: 6px;
        font-size: 12px;
        text-align: center;
    `;

    document.getElementById("phone")?.insertAdjacentElement(
        "afterend",
        debugElement
    );
    */
    // TEMPORARY DIAGNOSTIC END


    console.log("[Telegram] Booking.init() started");

        form = document.getElementById("form");
        status = document.getElementById("status");

        const phoneInput = document.getElementById("phone");

        console.log("[Telegram] Phone input:", !!phoneInput);

        if (phoneInput) {
            telegramLinkButton = document.createElement("button");

            telegramLinkButton.type = "button";
            telegramLinkButton.textContent = "✈️ Подключить Telegram";
            telegramLinkButton.className = "telegram-link-btn";
            telegramLinkButton.style.display = "none";

            phoneInput.insertAdjacentElement("afterend", telegramLinkButton);
            //status.insertAdjacentElement("afterend", telegramLinkButton);

            telegramLinkButton.addEventListener("click", connectTelegram);

            // Check phone when user leaves the field
            phoneInput.addEventListener("blur", () => {
                const phone = Utils.normalizePhone(phoneInput.value);
                checkTelegramAvailability(phone);
            });

            // Also check when phone value is changed
            phoneInput.addEventListener("change", () => {
                const phone = Utils.normalizePhone(phoneInput.value);
                checkTelegramAvailability(phone);
            });
        }

        // Cabinet elements
        cabinetWindow = document.getElementById("cabinetWindow");
        cabinetContent = document.getElementById("cabinetContent");
        closeCabinet = document.getElementById("closeCabinet");

        if (!form) {
            console.error("Booking form not found");
            return;
        }
        form.addEventListener("submit", submitBooking);
        // Close cabinet
        if (closeCabinet) {
            closeCabinet.addEventListener("click", () => {
                cabinetWindow.classList.add("hidden");
            });
        }
    }

    //-------------------------------------------------
    // Cabinet
    //-------------------------------------------------
    async function openCabinet() {
        console.log("OPEN CABINET");
        // --------------------------------------------
        // Get phone from booking form
        // --------------------------------------------
        const phoneInput = document.getElementById("phone");
        if (!phoneInput) {
            console.error("Phone input not found");
            return;
        }

        const phone = Utils.normalizePhone(phoneInput.value);

        // --------------------------------------------
        // No phone
        // --------------------------------------------

        if (phone === "") {
            alert("Введите номер телефона - Insert your phone number");
            return;
        }

        // --------------------------------------------
        // Validate phone
        // --------------------------------------------

        if (!Utils.validPhone(phone)) {
            alert("Введите корректный номер телефона - Enter a valid phone number");
            return;
        }

        try {

            // ----------------------------------------
            // Get booking history
            // ----------------------------------------
            const response = await fetch( "/api/cabinet/history?phone=" + encodeURIComponent(phone)
            );

            if (!response.ok) {
                throw new Error( "Не удалось получить записи - Failed to load bookings");
            }

            const bookings = await response.json();
            console.log("CABINET BOOKINGS:", bookings);

            // ----------------------------------------
            // No bookings
            // ----------------------------------------
            if (!Array.isArray(bookings) || bookings.length === 0) {

                // Do not open empty cabinet
                cabinetWindow.classList.add("hidden");
                alert( "Для этого номера записей нет - No bookings found");
                return;
            }

            // ----------------------------------------
            // Render bookings
            // ----------------------------------------
            renderHistory(bookings);
            // ----------------------------------------
            // Show cabinet
            // ----------------------------------------
            cabinetWindow.classList.remove("hidden");
        }
        catch (e) {
            console.error("CABINET ERROR:", e);
            cabinetWindow.classList.add("hidden");
            alert( "Не удалось загрузить записи - Failed to load bookings");
        }
    }


    //-------------------------------------------------
    // Booking status
    //-------------------------------------------------

    function statusText(status) {
        switch (status) {

            case "UPCOMING":
                return "🟢 Предстоящая";

            case "COMPLETED":
                return "🔵 Завершена";

            case "CANCELLED":
                return "🔴 Отменена";

            default:
                return status;
        }
    }


    //-------------------------------------------------
    // Render booking history
    //-------------------------------------------------
    function renderHistory(bookings) {
        if (!cabinetContent) {
            console.error("Cabinet content not found");
            return;
        }

        cabinetContent.innerHTML = "";
        bookings.forEach(booking => {
            let cancelButton = "";
            // Only upcoming bookings can be cancelled
            if (booking.status === "UPCOMING") {
                cancelButton = `
                    <button
                        class="cancel-booking-btn"
                        onclick="Booking.cancelBooking(${booking.id})">
                        ❌ ${t("cancelBooking") || "Cancel"}
                    </button>
                `;
            }

            cabinetContent.innerHTML += `
                <div class="cabinet-card">
                    <h3>${booking.service}</h3>
                    <p>📅 ${booking.date}</p>
                    <p>🕒 ${booking.time}</p>
                    <div class="status-badge ${booking.status.toLowerCase()}">
                        ${statusText(booking.status)}
                    </div>
                    ${cancelButton}
                </div>
            `;
        });
    }
    //-------------------------------------------------
    // Cancel Booking
    //-------------------------------------------------
    async function cancelBooking(id) {
        if (
            !confirm(t("confirmCancelBooking") || "Cancel this booking?")
        ) {
            return;
        }

        try {
            const response = await fetch(
                "/api/bookings/cancel",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        id: id
                    })
                }
            );

            if (!response.ok) {
                throw new Error(await response.text());
            }
            alert( t("bookingCancelled") || "Booking cancelled" );
            // Refresh cabinet
            await openCabinet();
        }
        catch (e) {
            console.error(e);
            alert(e.message);
        }
    }


    //-------------------------------------------------
    // Collect booking data
    //-------------------------------------------------
    function buildBooking() {
        return {
            name: form.name.value.trim(),
            phone: Utils.normalizePhone(form.phone.value),
            service:  Array.from(form.service.selectedOptions).map(option => option.textContent).join(", "),
            date:  form.date.value,
            time:  form.time.value
        };
    }

    //-------------------------------------------------
    // Validate booking
    //-------------------------------------------------
    function validateBooking(booking) {
        //------------------------------------------
        // Name
        //------------------------------------------
        if (booking.name.length === 0) {
            Utils.showError( t("nameRequired") || "Enter your name"  );
            return false;
        }

        //------------------------------------------
        // Phone
        //------------------------------------------
        if (!Utils.validPhone(booking.phone)) {
            Utils.showError(  t("phoneInvalid") ||  "Invalid phone number"  );
            return false;
        }

        //------------------------------------------
        // Date
        //------------------------------------------
        if (!booking.date) {
            Utils.showError(  t("chooseDate") ||  "Choose date" );
            return false;
        }

        //------------------------------------------
        // Time
        //------------------------------------------
        if (!booking.time) {
            Utils.showError(
                t("chooseTime") ||
                "Choose time"
            );
            return false;
        }
        return true;
    }


    //-------------------------------------------------
    // Telegram connection
    //-------------------------------------------------

    function showTelegramButton(phone) {

        console.log("[Telegram] showTelegramButton called");
        console.log("[Telegram] Button exists:", !!telegramLinkButton);
        console.log("[Telegram] Phone:", phone);

        if (!telegramLinkButton) return;

        telegramPhone = phone;
        telegramLinkButton.style.display = "block";

        console.log("[Telegram] Button display:", telegramLinkButton.style.display);
    }

    function hideTelegramButton() {
        if (!telegramLinkButton) return;

        telegramPhone = "";
        telegramLinkButton.style.display = "none";
    }

    async function connectTelegram() {

        if (!telegramPhone || !Utils.validPhone(telegramPhone)) {
            alert("Сначала укажите подтверждённый номер телефона.");
            return;
        }

        telegramLinkButton.disabled = true;
        telegramLinkButton.textContent = "Создание ссылки...";

        try {
            const response = await fetch("/api/telegram/link", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    phone: telegramPhone
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Не удалось создать ссылку Telegram"
                );
            }

            if (!result.link) {
                throw new Error("Telegram link was not returned");
            }

            // Open Telegram
            window.location.href = result.link;

        } catch (e) {
            console.error("Telegram connection error:", e);

            alert(e.message || "Ошибка подключения Telegram");

            telegramLinkButton.disabled = false;
            telegramLinkButton.textContent = "✈️ Подключить Telegram";
        }
    }

    async function checkTelegramAvailability(phone) {

        console.log("[Telegram] Availability check started:", phone);

        if (!Utils.validPhone(phone)) {
            hideTelegramButton();
            return;
        }

        try {
            // 1. Check SMS verification
            const verificationResponse = await fetch( "/api/sms/is-verified?phone=" + encodeURIComponent(phone) );

            if (!verificationResponse.ok) {
                hideTelegramButton();
                return;
            }

            const verified = await verificationResponse.json();

            if (!verified) {
                hideTelegramButton();
                return;
            }

            // 2. Check whether Telegram is already linked
            const telegramResponse = await fetch( "/api/telegram/is-linked?phone=" + encodeURIComponent(phone));

            if (!telegramResponse.ok) {
                hideTelegramButton();
                return;
            }

            const telegramLinked = await telegramResponse.json();
            console.log("[Telegram] Already linked:", telegramLinked);

            // 3. Show button only if Telegram is NOT linked
            if (telegramLinked) {
                hideTelegramButton();
            } else {
                showTelegramButton(phone);
            }

        } catch (e) {
            console.error("[Telegram] Availability check failed:", e);
            hideTelegramButton();
        }
    }


    //-------------------------------------------------
    // Submit booking
    //-------------------------------------------------
    async function submitBooking(event) {
        event.preventDefault();
        status.textContent = "";
        const booking = buildBooking();

        // ----------------------------------------
        // Check whether customer is already verified
        // ----------------------------------------
        const verifiedResponse = await fetch( "/api/sms/is-verified?phone=" +  encodeURIComponent(booking.phone) );
        const alreadyVerified =  await verifiedResponse.json();

        // ----------------------------------------
        // New customer → validate SMS
        // ----------------------------------------
        if (!alreadyVerified) {
            const code =  document .getElementById("codeInput") .value .trim();
            if (code.length === 0) {
                alert( "Введите SMS код - Insert the code" );
                return;
            }

            const validationResponse =
                await fetch(  "/api/sms/validate",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            phone: booking.phone,
                            code: code,
                            name: booking.name
                        })
                    }
                );

            const validation =  await validationResponse.json();

            if (!validation.valid) {
                alert(
                    "Неверный SMS код - Invalid code"
                );
                return;
            }
        }
        // ----------------------------------------
        // Validation
        // ----------------------------------------
        if (!validateBooking(booking)) {
            return;
        }

        try {
            // --------------------------------------
            // SMS validation
            // --------------------------------------
            const smsValid = await Sms.validateSMS();
            if (!smsValid) {
                return;
            }

            // --------------------------------------
            // Save booking
            // --------------------------------------

            await Utils.postJSON( "/api/bookings", booking );

            // --------------------------------------
            // SUCCESS
            // --------------------------------------
            status.textContent = t("bookingSuccess");

            // Keep verified phone for Telegram linking
            showTelegramButton(booking.phone);

            // --------------------------------------
            // Reset Form
            // --------------------------------------
            reset();
        }
        catch (e) {
            console.error(e);
            Utils.showError(e.message);
        }
    }

    //-------------------------------------------------
    // Reset form
    //-------------------------------------------------
    function reset() {
        form.reset();
        Sms.reset();
        Calendar.resetTime();
    }

    //-------------------------------------------------
    // Public API
    //-------------------------------------------------
    return {
        init,
        // IMPORTANT:
        // mobile-navigation.js uses this
        openCabinet,
        cancelBooking,
        showTelegramButton,
        hideTelegramButton,
        checkTelegramAvailability
    };
})();
