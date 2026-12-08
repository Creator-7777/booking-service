
package com.alena.booking.scheduler;

import com.alena.booking.entity.Appointment;
import com.alena.booking.entity.VerifiedCustomer;
import com.alena.booking.repository.AppointmentRepository;
import com.alena.booking.repository.VerifiedCustomerRepository;
import com.alena.booking.service.TelegramService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class ReminderScheduler {

    private static final ZoneId ZONE = ZoneId.of("Asia/Jerusalem");
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd.MM.yyyy");

    private final AppointmentRepository appointmentRepository;
    private final VerifiedCustomerRepository customerRepository;
    private final TelegramService telegramService;

    @Scheduled(fixedRate = 21_600_000)  // schedule each 6 hours
    public void sendAppointmentReminders() {

        LocalDateTime now = LocalDateTime.now(ZONE);

        log.info("<<<< Checking appointments for Telegram reminders >>>>");

        // Check today's and tomorrow's appointments.
        List<Appointment> appointments = new java.util.ArrayList<>();
        appointments.addAll(appointmentRepository.findByAppointmentDateAndReminderSentAtIsNull(now.toLocalDate()));
        appointments.addAll(appointmentRepository.findByAppointmentDateAndReminderSentAtIsNull(now.toLocalDate().plusDays(1)));

        for (Appointment appointment : appointments) {
            try {
                processReminder(appointment, now);
            } catch (Exception ex) {
                log.error("Failed to process reminder for appointment ID {}", appointment.getId(), ex);
            }
        }
    }

    private void processReminder(Appointment appointment, LocalDateTime now) {
        // Parse appointment start time from format 10:00–12:00.
        String[] timeParts = appointment.getAppointmentTime().split("–", 2);
        if (timeParts.length != 2) {
            log.warn("Invalid appointment time format for appointment ID {}", appointment.getId());
            return;
        }

        LocalTime startTime = LocalTime.parse(timeParts[0].trim());
        LocalDateTime appointmentDateTime = LocalDateTime.of(appointment.getAppointmentDate(), startTime);

        // Ignore appointments that have already started.
        if (!appointmentDateTime.isAfter(now)) {
            return;
        }

        // Send when the appointment is within the next 24 hours.
        // This also allows a delayed reminder after an application restart.
        if (appointmentDateTime.isAfter(now.plusHours(24))) {
            return;
        }

        // Find the customer by phone.
        VerifiedCustomer customer = customerRepository.findByPhone(appointment.getPhone()).orElse(null);

        if (customer == null) {
            log.info("Verified customer not found for appointment ID {}", appointment.getId());
            return;
        }

        // Telegram must be linked and enabled.
        if (!Boolean.TRUE.equals(customer.getTelegramEnabled()) || customer.getTelegramChatId() == null) {
            log.info("Telegram is not linked for appointment phone {}", appointment.getPhone());
            return;
        }

        String message = """
                💅 <b>Elena Nails — напоминание о записи!</b>

                Здравствуйте, %s!
                Напоминаем, что завтра у вас запись:

                📅 Дата: %s
                🕐 Время: %s
                💅 Услуга: %s

                Будем рады вас видеть! ❤️
                """.formatted(
                escapeHtml(appointment.getCustomerName()),
                appointment.getAppointmentDate().format(DATE_FORMAT),
                escapeHtml(appointment.getAppointmentTime()),
                escapeHtml(appointment.getServices())
        );

        // Mark as sent only if Telegram accepts the message.
        boolean sent = telegramService.sendCustomerMessage(customer.getTelegramChatId(), message);
        if (sent) {
            appointment.setReminderSentAt(LocalDateTime.now(ZONE));
            appointmentRepository.save(appointment);
            log.info("Telegram reminder sent for appointment {}", appointment.getCustomerName());
        } else {
            log.warn("Telegram reminder was not sent for appointment  {}", appointment.getCustomerName());
        }
    }

    private String escapeHtml(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }
}
