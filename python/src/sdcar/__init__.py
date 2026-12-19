"""Python tools for the self-driving car project.

The modules here mirror the JavaScript simulator in ``src/core`` so that a
brain trained in one can be checked in the other.
"""

import logging

__version__ = "0.1.0"

# Library code logs but never configures handlers; the caller decides.
logging.getLogger(__name__).addHandler(logging.NullHandler())
