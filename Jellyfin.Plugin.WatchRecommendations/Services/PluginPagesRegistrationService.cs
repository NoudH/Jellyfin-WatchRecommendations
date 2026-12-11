using System.Reflection;
using System.Runtime.Loader;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.WatchRecommendations.Services;

public sealed class PluginPagesRegistrationService : BackgroundService
{
    private const string PluginPagesAssemblyName = "Jellyfin.Plugin.PluginPages";
    private const string PluginInterfaceTypeName = "Jellyfin.Plugin.PluginPages.PluginInterface";
    private const string NewtonsoftJsonAssemblyName = "Newtonsoft.Json";
    private const string JObjectTypeName = "Newtonsoft.Json.Linq.JObject";
    private const string PageId = "watch-recommendations";

    private const string PageJson = """
                                    {
                                      "id": "watch-recommendations",
                                      "url": "/WatchRecommendations/pages/watchRecommendationsPage",
                                      "displayText": "Recommended",
                                      "icon": "recommend"
                                    }
                                    """;

    private readonly ILogger<PluginPagesRegistrationService> _logger;
    private bool _registered;

    public PluginPagesRegistrationService(ILogger<PluginPagesRegistrationService> logger)
    {
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        for (var attempt = 0; attempt < 30 && !stoppingToken.IsCancellationRequested; attempt++)
        {
            try
            {
                if (TryRegisterPage()) return;
            }
            catch (Exception exception)
            {
                _logger.LogError(exception, "Could not register the recommendations page with Plugin Pages.");
                return;
            }

            await Task.Delay(TimeSpan.FromSeconds(1), stoppingToken).ConfigureAwait(false);
        }

        _logger.LogInformation("Plugin Pages v3 is not available; the recommendations page was not added to the menu.");
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        await base.StopAsync(cancellationToken).ConfigureAwait(false);
        if (_registered) TryRemovePage();
    }

    private bool TryRegisterPage()
    {
        var pluginPagesAssembly = AssemblyLoadContext.All
            .SelectMany(loadContext => loadContext.Assemblies)
            .FirstOrDefault(assembly => string.Equals(
                assembly.GetName().Name,
                PluginPagesAssemblyName,
                StringComparison.Ordinal));
        var pluginInterface = pluginPagesAssembly?.GetType(PluginInterfaceTypeName, false);
        var registerPage = FindMethod(pluginInterface, "RegisterPage", "Newtonsoft.Json.Linq.JObject");
        if (pluginPagesAssembly is null || registerPage is null) return false;

        var loadContext = AssemblyLoadContext.GetLoadContext(pluginPagesAssembly);
        var jsonAssembly = loadContext?.LoadFromAssemblyName(new AssemblyName(NewtonsoftJsonAssemblyName));
        var jobjectType = jsonAssembly?.GetType(JObjectTypeName, false);
        var parse = jobjectType?.GetMethods(BindingFlags.Public | BindingFlags.Static)
            .FirstOrDefault(method => method.Name == "Parse"
                                      && method.GetParameters() is [{ ParameterType: var parameterType }]
                                      && parameterType == typeof(string));
        var page = parse?.Invoke(null, [PageJson]);
        if (page is null) return false;

        registerPage.Invoke(null, [page]);
        _registered = true;
        _logger.LogInformation("Registered the recommendations page with Plugin Pages.");
        return true;
    }

    private void TryRemovePage()
    {
        try
        {
            var pluginInterface = AssemblyLoadContext.All
                .SelectMany(loadContext => loadContext.Assemblies)
                .FirstOrDefault(assembly => string.Equals(
                    assembly.GetName().Name,
                    PluginPagesAssemblyName,
                    StringComparison.Ordinal))?
                .GetType(PluginInterfaceTypeName, false);
            var removePage = FindMethod(pluginInterface, "RemovePage", typeof(string).FullName!);
            removePage?.Invoke(null, [PageId]);
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception,
                "Could not remove the recommendations page from Plugin Pages during shutdown.");
        }
    }

    private static MethodInfo? FindMethod(Type? type, string methodName, string parameterTypeName)
    {
        return type?.GetMethods(BindingFlags.Public | BindingFlags.Static)
            .FirstOrDefault(method => method.Name == methodName
                                      && method.GetParameters() is [{ ParameterType: var parameterType }]
                                      && string.Equals(parameterType.FullName, parameterTypeName,
                                          StringComparison.Ordinal));
    }
}