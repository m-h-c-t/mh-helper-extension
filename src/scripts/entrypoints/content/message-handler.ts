import { badgeTimerBridge } from '@scripts/features/badge-timer/badge-timer.protocol';
import { crownTrackerBridge } from '@scripts/features/crown-tracker/crown-tracker.protocol';
import { extensionLogBridge } from '@scripts/features/extension-log/extension-log.protocol';
import { registerBridges } from '@scripts/services/messaging/bridge';

// Relays messages between the page (main world) and the background, as routed by each bridge.
registerBridges([badgeTimerBridge, crownTrackerBridge, extensionLogBridge]);
