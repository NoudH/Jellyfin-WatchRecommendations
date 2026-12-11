using Jellyfin.Plugin.WatchRecommendations.ScheduledTasks;
using MediaBrowser.Model.Tasks;
using Xunit;

namespace Jellyfin.Plugin.WatchRecommendations.Tests;

public class RebuildRecommendationsTaskTests
{
    [Fact]
    public void DefaultTriggersIncludeStartupAndDailyInterval()
    {
        var task = new RebuildRecommendationsTask(null!);

        var triggers = task.GetDefaultTriggers().ToArray();

        Assert.Contains(triggers, trigger => trigger.Type == TaskTriggerInfoType.StartupTrigger);
        Assert.Contains(triggers, trigger =>
            trigger.Type == TaskTriggerInfoType.IntervalTrigger
            && trigger.IntervalTicks == TimeSpan.FromHours(24).Ticks);
    }
}