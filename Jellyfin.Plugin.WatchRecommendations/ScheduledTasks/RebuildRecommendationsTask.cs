using Jellyfin.Plugin.WatchRecommendations.Services;
using MediaBrowser.Model.Tasks;

namespace Jellyfin.Plugin.WatchRecommendations.ScheduledTasks;

public class RebuildRecommendationsTask : IScheduledTask, IConfigurableScheduledTask
{
    private readonly RecommendationsRefreshService _refreshService;

    public RebuildRecommendationsTask(RecommendationsRefreshService refreshService)
    {
        _refreshService = refreshService;
    }

    public bool IsHidden => false;

    public bool IsEnabled => true;

    public bool IsLogged => true;

    public string Name => "Rebuild Watch Recommendations";

    public string Key => "WatchRecommendationsRebuild";

    public string Description => "Recalculates the personalized watch recommendations for Jellyfin users.";

    public string Category => "Watch Recommendations";

    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers()
    {
        return
        [
            new TaskTriggerInfo
            {
                Type = TaskTriggerInfoType.StartupTrigger
            },
            new TaskTriggerInfo
            {
                Type = TaskTriggerInfoType.IntervalTrigger,
                IntervalTicks = TimeSpan.FromHours(24).Ticks
            }
        ];
    }

    public Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        return _refreshService.RefreshAllUsersAsync(progress, cancellationToken);
    }
}