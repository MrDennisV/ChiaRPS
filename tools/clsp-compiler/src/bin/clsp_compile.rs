use std::env;
use std::fs;
use std::path::PathBuf;

#[cfg(unix)]
use libc::{close, dup, dup2, STDERR_FILENO};
use clsp_compiler::{compile_clsp_with_includes, hex_output_paths};

fn print_usage(program: &str) {
    eprintln!(
        "Usage: {program} [options] <file.clsp>\n\
         Options:\n\
           -i, --include <path>      Add an include path (can be repeated)\n\
           --no-default-includes     Don't automatically add 'clsp' and '.'\n\
           --raw-output              Return hex without trailing newline\n\
           -v, --verbose             Show compilation errors (don't silence stderr)\n\
           -h, --help                Show this help"
    );
}

fn main() -> Result<(), String> {
    let args: Vec<String> = env::args().collect();
    if args.len() <= 1 {
        print_usage(&args.get(0).cloned().unwrap_or_default());
        std::process::exit(1);
    }

    let mut include_paths: Vec<String> = Vec::new();
    let mut add_defaults = true;
    let mut raw_output = false;
    let mut verbose = false;
    let mut target_path: Option<String> = None;
    let mut i = 1;

    while i < args.len() {
        match args[i].as_str() {
            "-h" | "--help" => {
                print_usage(&args[0]);
                return Ok(());
            }
            "-i" | "--include" => {
                if i + 1 >= args.len() {
                    return Err(format!("{} requires a path", args[i]));
                }
                include_paths.push(args[i + 1].clone());
                i += 1;
            }
            "--no-default-includes" => add_defaults = false,
            "--raw-output" => raw_output = true,
            "-v" | "--verbose" => verbose = true,
            "--" => {
                i += 1;
                if i >= args.len() {
                    return Err("Expected a file after --".to_string());
                }
                target_path = Some(args[i].to_string());
                break;
            }
            arg if arg.starts_with('-') => {
                return Err(format!("Unknown option: {arg}"));
            }
            path => {
                if target_path.is_some() {
                    return Err(format!(
                        "Multiple files provided: {:?} and {:?}",
                        target_path, path
                    ));
                }
                target_path = Some(path.to_string());
            }
        }
        i += 1;
    }

    let target_path = target_path.ok_or_else(|| "Missing .clsp file".to_string())?;
    let expanded = PathBuf::from(&target_path);
    if !expanded.exists() {
        return Err(format!("File not found: {}", expanded.display()));
    }

    if add_defaults {
        include_paths.push("clsp".to_string());
        include_paths.push(".".to_string());
    }

    let compile_result = if verbose {
        compile_clsp_with_includes(&target_path, &include_paths)
            .map_err(|e| format!("{e:?}"))
    } else {
        with_silenced_stderr(|| {
            compile_clsp_with_includes(&target_path, &include_paths)
                .map_err(|e| format!("{e:?}"))
        })
    };

    compile_result.map_err(|e| format!("Error compiling {target_path}: {e}"))?;

    let hex_paths = hex_output_paths(&target_path);
    if hex_paths.is_empty() {
        return Err("No .hex files were generated".to_string());
    }

    let multiple = hex_paths.len() > 1;
    for path in hex_paths {
        let content = fs::read_to_string(&path)
            .map_err(|e| format!("Could not read {path}: {e:?}"))?;
        if !raw_output {
            if multiple {
                println!("# {path}");
            }
            println!("{content}");
        } else {
            print!("{content}");
        }
    }
    Ok(())
}

fn with_silenced_stderr<F, T>(f: F) -> Result<T, String>
where
    F: FnOnce() -> Result<T, String>,
{
    #[cfg(unix)]
    unsafe {
        use std::os::unix::io::AsRawFd;

        let old_stderr = dup(STDERR_FILENO);
        let devnull = fs::OpenOptions::new()
            .write(true)
            .open("/dev/null")
            .map_err(|e| format!("open /dev/null: {e:?}"))?;
        dup2(devnull.as_raw_fd(), STDERR_FILENO);
        let result = f();
        dup2(old_stderr, STDERR_FILENO);
        close(old_stderr);
        return result;
    }

    #[cfg(not(unix))]
    {
        f()
    }
}
