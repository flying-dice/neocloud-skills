return {
	package = { name = "skills", version = "0.0.0-dev" },
	neoc = {
		runtime = "0.4.0-alpha.2",
		entry = "main.luau",
		allow = { "@neoc/yaml" },
		targets = { "linux_x64" },
	},
}
