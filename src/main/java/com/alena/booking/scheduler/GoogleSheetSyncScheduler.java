package com.alena.booking.scheduler;

import com.alena.booking.service.GoogleSheetSyncService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class GoogleSheetSyncScheduler {

    private final GoogleSheetSyncService syncService;

    //@Scheduled(fixedDelay = 86_400_000) // once per day
    public void synchronize() {
        syncService.syncAll();

    }

}