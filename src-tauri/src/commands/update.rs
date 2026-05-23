use serde::{Deserialize, Serialize};
use std::env::consts::{ARCH, OS};

const REPO_API_URL: &str =
    "https://api.github.com/repos/JG1995/fm-valuescout-react/releases/latest";

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    body: Option<String>,
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Serialize)]
pub struct UpdateInfo {
    pub version: String,
    pub changelog: String,
    pub download_url: String,
}

fn strip_markdown(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut prev_blank = false;

    for line in input.lines() {
        let trimmed = line.trim();

        if trimmed.starts_with('#') {
            let content = trimmed.trim_start_matches('#').trim();
            if !content.is_empty() {
                if !out.is_empty() && !prev_blank {
                    out.push('\n');
                }
                out.push_str(content);
                out.push('\n');
                prev_blank = false;
            }
            continue;
        }

        if trimmed.is_empty() {
            if !prev_blank && !out.is_empty() {
                prev_blank = true;
                out.push('\n');
            }
            continue;
        }

        if !out.is_empty() && !prev_blank {
            out.push('\n');
        }
        prev_blank = false;

        let mut processed = trimmed.to_string();
        processed = processed.replace("**", "");
        processed = processed.replace("__", "");

        if processed.starts_with("- ") || processed.starts_with("* ") {
            processed = format!("• {}", &processed[2..]);
        } else if processed.starts_with("+ ") {
            processed = format!("• {}", &processed[2..]);
        }

        out.push_str(&processed);
        out.push('\n');
    }

    let result = out.trim_end().to_string();
    result
}

fn pick_asset_url(assets: &[GitHubAsset]) -> Option<String> {
    let target = format!("{}-{}", OS, ARCH);

    let preferred = assets.iter().find(|a| a.name.contains(&target));
    if let Some(a) = preferred {
        return Some(a.browser_download_url.clone());
    }

    let (prefix, secondary) = match (OS, ARCH) {
        ("windows", "x86_64") => ("x64-setup.exe", Some("x64.msi")),
        ("macos", "aarch64") => ("aarch64.dmg", None),
        ("macos", "x86_64") => ("x64.dmg", None),
        ("linux", "x86_64") => ("amd64.AppImage", Some(".deb")),
        _ => ("", None),
    };

    if !prefix.is_empty() {
        if let Some(a) = assets.iter().find(|a| a.name.contains(prefix)) {
            return Some(a.browser_download_url.clone());
        }
    }

    if let Some(alt) = secondary {
        if let Some(a) = assets.iter().find(|a| a.name.contains(alt)) {
            return Some(a.browser_download_url.clone());
        }
    }

    let extension = match OS {
        "windows" => ".exe",
        "macos" => ".dmg",
        "linux" => ".AppImage",
        _ => return None,
    };

    assets
        .iter()
        .find(|a| a.name.ends_with(extension))
        .map(|a| a.browser_download_url.clone())
}

#[tauri::command]
pub fn check_for_updates() -> Result<Option<UpdateInfo>, String> {
    let current = env!("CARGO_PKG_VERSION")
        .parse::<semver::Version>()
        .map_err(|e| format!("Invalid current version: {e}"))?;

    let client = reqwest::blocking::Client::builder()
        .user_agent("fm-valuescout")
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {e}"))?;

    let response = client
        .get(REPO_API_URL)
        .send()
        .map_err(|e| format!("Network error: {e}"))?;

    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }

    if response.status() == reqwest::StatusCode::FORBIDDEN {
        return Err("Rate limited by GitHub, try again later".to_string());
    }

    if !response.status().is_success() {
        return Err(format!("GitHub API returned status {}", response.status()));
    }

    let release: GitHubRelease = response
        .json()
        .map_err(|e| format!("Failed to parse GitHub response: {e}"))?;

    let tag = release.tag_name.strip_prefix('v').unwrap_or(&release.tag_name);
    let remote: semver::Version = tag
        .parse()
        .map_err(|e| format!("Invalid remote version '{}': {e}", release.tag_name))?;

    if remote <= current {
        return Ok(None);
    }

    let download_url = pick_asset_url(&release.assets).ok_or_else(|| {
        format!(
            "No matching download found for {}-{}",
            OS, ARCH
        )
    })?;

    let changelog = release
        .body
        .as_deref()
        .map(strip_markdown)
        .unwrap_or_default();

    Ok(Some(UpdateInfo {
        version: release.tag_name,
        changelog,
        download_url,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strip_markdown_headers() {
        let input = "## What's New\n- Fixed thing\n- Added thing";
        let result = strip_markdown(input);
        assert!(result.contains("What's New"));
        assert!(!result.contains("##"));
        assert!(result.contains("• Fixed thing"));
        assert!(result.contains("• Added thing"));
    }

    #[test]
    fn strip_markdown_bold() {
        let input = "This is **bold** and __underlined__";
        let result = strip_markdown(input);
        assert!(!result.contains("**"));
        assert!(!result.contains("__"));
        assert!(result.contains("bold"));
        assert!(result.contains("underlined"));
    }

    #[test]
    fn strip_markdown_bullet_variants() {
        let input = "- Dash bullet\n* Star bullet\n+ Plus bullet\nPlain line";
        let result = strip_markdown(input);
        assert!(result.contains("• Dash bullet"));
        assert!(result.contains("• Star bullet"));
        assert!(result.contains("• Plus bullet"));
        assert!(result.contains("Plain line"));
        assert!(!result.contains("- Dash"));
        assert!(!result.contains("* Star"));
        assert!(!result.contains("+ Plus"));
    }

    #[test]
    fn strip_markdown_collapses_blanks() {
        let input = "Line 1\n\n\n\nLine 2";
        let result = strip_markdown(input);
        assert_eq!(result, "Line 1\n\nLine 2");
    }

    #[test]
    fn strip_markdown_empty_input() {
        assert_eq!(strip_markdown(""), "");
    }

    #[test]
    fn pick_asset_windows_x64() {
        let assets = vec![
            GitHubAsset {
                name: "fm-valuescout_0.2.0_aarch64.dmg".to_string(),
                browser_download_url: "https://example.com/aarch64.dmg".to_string(),
            },
            GitHubAsset {
                name: "fm-valuescout_0.2.0_x64-setup.exe".to_string(),
                browser_download_url: "https://example.com/setup.exe".to_string(),
            },
        ];
        let url = pick_asset_url_with_os_arch("windows", "x86_64", &assets);
        assert_eq!(url, Some("https://example.com/setup.exe".to_string()));
    }

    #[test]
    fn pick_asset_macos_aarch64() {
        let assets = vec![
            GitHubAsset {
                name: "fm-valuescout_0.2.0_aarch64.dmg".to_string(),
                browser_download_url: "https://example.com/aarch64.dmg".to_string(),
            },
            GitHubAsset {
                name: "fm-valuescout_0.2.0_x64-setup.exe".to_string(),
                browser_download_url: "https://example.com/setup.exe".to_string(),
            },
        ];
        let url = pick_asset_url_with_os_arch("macos", "aarch64", &assets);
        assert_eq!(url, Some("https://example.com/aarch64.dmg".to_string()));
    }

    #[test]
    fn pick_asset_fallback_to_extension() {
        let assets = vec![
            GitHubAsset {
                name: "other-file.zip".to_string(),
                browser_download_url: "https://example.com/other.zip".to_string(),
            },
            GitHubAsset {
                name: "fm-valuescout_0.2.0_amd64.AppImage".to_string(),
                browser_download_url: "https://example.com/app.AppImage".to_string(),
            },
        ];
        let url = pick_asset_url_with_os_arch("linux", "x86_64", &assets);
        assert_eq!(url, Some("https://example.com/app.AppImage".to_string()));
    }

    #[test]
    fn pick_asset_nothing_matches() {
        let assets = vec![GitHubAsset {
            name: "source.tar.gz".to_string(),
            browser_download_url: "https://example.com/source.tar.gz".to_string(),
        }];
        let url = pick_asset_url_with_os_arch("windows", "x86_64", &assets);
        assert_eq!(url, None);
    }

    fn pick_asset_url_with_os_arch(
        os: &str,
        arch: &str,
        assets: &[GitHubAsset],
    ) -> Option<String> {
        let target = format!("{}-{}", os, arch);

        let preferred = assets.iter().find(|a| a.name.contains(&target));
        if let Some(a) = preferred {
            return Some(a.browser_download_url.clone());
        }

        let (prefix, secondary) = match (os, arch) {
            ("windows", "x86_64") => ("x64-setup.exe", Some("x64.msi")),
            ("macos", "aarch64") => ("aarch64.dmg", None),
            ("macos", "x86_64") => ("x64.dmg", None),
            ("linux", "x86_64") => ("amd64.AppImage", Some(".deb")),
            _ => ("", None),
        };

        if !prefix.is_empty() {
            if let Some(a) = assets.iter().find(|a| a.name.contains(prefix)) {
                return Some(a.browser_download_url.clone());
            }
        }

        if let Some(alt) = secondary {
            if let Some(a) = assets.iter().find(|a| a.name.contains(alt)) {
                return Some(a.browser_download_url.clone());
            }
        }

        let extension = match os {
            "windows" => ".exe",
            "macos" => ".dmg",
            "linux" => ".AppImage",
            _ => return None,
        };

        assets
            .iter()
            .find(|a| a.name.ends_with(extension))
            .map(|a| a.browser_download_url.clone())
    }
}
