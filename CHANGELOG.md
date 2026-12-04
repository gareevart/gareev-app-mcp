## 2.1.0

- Connect the stdio package to the hosted Gareev MCP without Supabase keys.
- Keep local stdio configurations and the existing executable working.
- Publish under the existing npm name, @gareev/gareev-app-mcp.

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2025-09-13

### Added
- Initial release of Supabase App MCP Server
- Blog post management tools (`get_blog_posts`, `create_blog_post`)
- Newsletter/broadcast management (`get_broadcasts`, `get_subscribers`, `get_broadcast_groups`)
- User profile management (`get_user_profiles`)
- Image management (`get_images`)
- Application statistics (`get_app_stats`)
- Automatic installation script (`install.sh`)
- Comprehensive user documentation
- GitHub Actions for CI/CD
- Support for both anon and service role Supabase keys
- Natural language command processing
- Row Level Security (RLS) policy compliance

### Security
- Environment variable validation
- Secure API endpoint communication
- Supabase authentication integration

### Documentation
- Complete user guide with troubleshooting
- Installation instructions for multiple platforms
- API reference and examples
- Contributing guidelines

[Unreleased]: https://github.com/your-username/supabase-app-mcp-server/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/gareevart/gareev-app-mcp/releases/tag/v0.1.0
